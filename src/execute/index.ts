/**
 * Atomic mutate executor.
 *
 * executeMutateAtomic wraps `customer.mutateResources(ops, { partial_failure: false })`
 * with:
 *   - sandbox safety assertion (fails closed before network I/O)
 *   - per-customer CircuitBreaker from @foundrynorth/core/resilience
 *   - API_RETRY preset retry loop (exponential backoff + jitter) for
 *     transient classifications only
 *   - timing instrumentation
 *
 * dryRunMutate uses `validate_only: true` and disables the retry loop on
 * REQUEST-class errors because the caller's goal is to surface validation
 * errors verbatim.
 */

import type { MutateOperation, services } from "google-ads-api";
import {
  API_RETRY,
  calculateRetryDelay,
  type RetryPreset,
} from "@foundrynorth/core/resilience";
import { createGoogleAdsClient } from "../auth/index.js";
import { assertSandboxSafety } from "../sandbox/index.js";
import {
  GoogleAdsTransientError,
  GoogleAdsRequestError,
  GoogleAdsError,
} from "../errors.js";
import {
  classifyGoogleAdsError,
  getBreakerForCustomer,
  runThroughBreaker,
  type BreakerOptionOverrides,
} from "../resilience/internal.js";
import type { ExecuteOptions, ExecuteResult, GoogleAdsConfig } from "../types.js";

export interface ExecuteMutateInternalDeps {
  /** Injection hook used by tests; production path resolves the real client. */
  readonly client?: ReturnType<typeof createGoogleAdsClient>;
  readonly config?: GoogleAdsConfig;
  readonly retryPreset?: RetryPreset;
  readonly breakerOverrides?: BreakerOptionOverrides;
  readonly sleep?: (ms: number) => Promise<void>;
}

const DEFAULT_TIMEOUT_MS = 60_000;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute a batch of mutate operations atomically against the given
 * customer. Throws a `GoogleAdsError` subclass on final failure; attempt
 * count and duration are included in the success payload for observability.
 */
export async function executeMutateAtomic<T>(
  customerId: string,
  ops: readonly MutateOperation<T>[],
  opts: ExecuteOptions = {},
  deps: ExecuteMutateInternalDeps = {},
): Promise<ExecuteResult> {
  return doExecute(customerId, ops, opts, deps, {
    validateOnly: false,
    retryOnRequestError: false,
  });
}

/**
 * Validate a batch server-side (`validate_only: true`) without applying.
 * Returns the same shape as `executeMutateAtomic`; `resourceNames` will
 * echo temporary names without persisting anything.
 */
export async function dryRunMutate<T>(
  customerId: string,
  ops: readonly MutateOperation<T>[],
  opts: ExecuteOptions = {},
  deps: ExecuteMutateInternalDeps = {},
): Promise<ExecuteResult> {
  return doExecute(customerId, ops, opts, deps, {
    validateOnly: true,
    retryOnRequestError: false,
  });
}

async function doExecute<T>(
  customerId: string,
  ops: readonly MutateOperation<T>[],
  opts: ExecuteOptions,
  deps: ExecuteMutateInternalDeps,
  mode: { validateOnly: boolean; retryOnRequestError: boolean },
): Promise<ExecuteResult> {
  if (ops.length === 0) {
    throw new GoogleAdsRequestError(
      "executeMutateAtomic requires at least one MutateOperation",
      { code: "EMPTY_BATCH" },
    );
  }

  const client = deps.client ?? createGoogleAdsClient();
  const config = deps.config ?? client.config;

  // Fail closed before any network I/O — matches feedback_no_failopen_auth.
  const normalizedCustomerId = assertSandboxSafety({
    customerId,
    mode: config.mode,
    activeCustomerId: config.activeCustomerId,
    allowlist: config.sandboxAllowlist,
  });

  const preset = deps.retryPreset ?? API_RETRY;
  const sleep = deps.sleep ?? defaultSleep;
  const breaker = getBreakerForCustomer(normalizedCustomerId, deps.breakerOverrides);
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const started = Date.now();
  let attempts = 0;
  let lastError: GoogleAdsError | undefined;

  const maxAttempts = mode.validateOnly ? 1 : preset.maxAttempts;

  while (attempts < maxAttempts) {
    attempts++;

    if (Date.now() - started > timeoutMs) {
      throw (
        lastError ??
        new GoogleAdsTransientError(
          `executeMutateAtomic exceeded ${timeoutMs}ms timeout`,
          { code: "TIMEOUT" },
        )
      );
    }

    try {
      const response = await runThroughBreaker(
        breaker,
        normalizedCustomerId,
        () =>
          client
            .customer(normalizedCustomerId, opts.loginCustomerId)
            .mutateResources(ops as MutateOperation<T>[], {
              partial_failure: false,
              validate_only: mode.validateOnly,
            }),
      );
      return buildSuccess(response, attempts, started);
    } catch (err) {
      lastError = classifyGoogleAdsError(err);
      const retryable =
        lastError instanceof GoogleAdsTransientError &&
        attempts < maxAttempts &&
        !mode.validateOnly;
      if (!retryable) throw lastError;
      const delay = calculateRetryDelay(preset, attempts - 1);
      console.warn(
        `[GoogleAds] transient mutate failure for ${normalizedCustomerId} (attempt ${attempts}/${maxAttempts}) — retrying in ${delay}ms`,
      );
      await sleep(delay);
    }
  }

  // Unreachable: retryable path throws; non-retryable path returns. Guard anyway.
  throw (
    lastError ??
    new GoogleAdsTransientError("executeMutateAtomic exhausted retries without error", {
      code: "RETRIES_EXHAUSTED",
    })
  );
}

function buildSuccess(
  response: services.MutateGoogleAdsResponse,
  attempts: number,
  started: number,
): ExecuteResult {
  const resourceNames: string[] = [];
  for (const result of response.mutate_operation_responses ?? []) {
    const rn = extractResourceName(result);
    if (rn) resourceNames.push(rn);
  }
  return {
    resourceNames,
    durationMs: Date.now() - started,
    attempts,
  };
}

/**
 * The response discriminant is a oneof over entity-specific operation
 * responses, each of which exposes its own `resource_name`. Rather than
 * switch on every entity, we scan the object for the first string-valued
 * `resource_name` on the inner payload.
 */
function extractResourceName(
  op: services.IMutateOperationResponse,
): string | undefined {
  for (const key of Object.keys(op)) {
    const nested = (op as unknown as Record<string, unknown>)[key];
    if (nested && typeof nested === "object" && "resource_name" in nested) {
      const rn = (nested as { resource_name?: string }).resource_name;
      if (typeof rn === "string" && rn.length > 0) return rn;
    }
  }
  return undefined;
}
