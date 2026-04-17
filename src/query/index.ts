/**
 * GAQL query wrapper.
 *
 * `query<T>` returns an AsyncIterable that streams rows one-by-one via the
 * library's `queryStream` (internally a searchStream RPC). The entire
 * stream is wrapped in one retry attempt using INTEGRATION_RETRY — Google
 * Ads reporting is bulky and benefits from a longer retry budget.
 *
 * `queryAll<T>` buffers every row into memory. Use only for small result
 * sets (< 1000 rows); otherwise use `query<T>` and consume incrementally.
 */

import {
  INTEGRATION_RETRY,
  calculateRetryDelay,
  type RetryPreset,
} from "@foundrynorth/core/resilience";
import { createGoogleAdsClient } from "../auth/index.js";
import { assertSandboxSafety } from "../sandbox/index.js";
import { GoogleAdsRequestError, GoogleAdsTransientError } from "../errors.js";
import {
  classifyGoogleAdsError,
  getBreakerForCustomer,
  runThroughBreaker,
  type BreakerOptionOverrides,
} from "../resilience/internal.js";
import type { GoogleAdsConfig } from "../types.js";

export interface QueryDeps {
  readonly client?: ReturnType<typeof createGoogleAdsClient>;
  readonly config?: GoogleAdsConfig;
  readonly retryPreset?: RetryPreset;
  readonly breakerOverrides?: BreakerOptionOverrides;
  readonly sleep?: (ms: number) => Promise<void>;
}

export interface QueryOptions {
  readonly loginCustomerId?: string;
  /** Soft cap for `queryAll` — throws if exceeded. Default 10_000. */
  readonly maxBufferedRows?: number;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Stream a GAQL query as an async iterable. Consumers:
 *
 *   for await (const row of query<CampaignRow>(id, "SELECT ...")) { ... }
 *
 * Retries are attempted only for failures raised before the first row is
 * yielded (sandbox assertion, breaker check, stream construction). Once
 * the library begins yielding rows, mid-stream failures are classified
 * and propagated to the consumer without retry — restarting a streaming
 * read partway through is not safe for report consumers that track
 * cursor state.
 */
export async function* query<T>(
  customerId: string,
  gaql: string,
  opts: QueryOptions = {},
  deps: QueryDeps = {},
): AsyncGenerator<T> {
  const client = deps.client ?? createGoogleAdsClient();
  const config = deps.config ?? client.config;
  const preset = deps.retryPreset ?? INTEGRATION_RETRY;
  const sleep = deps.sleep ?? defaultSleep;

  const normalizedCustomerId = assertSandboxSafety({
    customerId,
    mode: config.mode,
    activeCustomerId: config.activeCustomerId,
    allowlist: config.sandboxAllowlist,
  });
  const breaker = getBreakerForCustomer(normalizedCustomerId, deps.breakerOverrides);

  let attempts = 0;
  let stream: AsyncGenerator<T> | null = null;

  while (stream === null) {
    attempts++;
    try {
      stream = await runThroughBreaker(breaker, normalizedCustomerId, async () =>
        client
          .customer(normalizedCustomerId, opts.loginCustomerId)
          .queryStream<T>(gaql),
      );
    } catch (err) {
      const classified = classifyGoogleAdsError(err);
      const retryable =
        classified instanceof GoogleAdsTransientError && attempts < preset.maxAttempts;
      if (!retryable) throw classified;
      const delay = calculateRetryDelay(preset, attempts - 1);
      console.warn(
        `[GoogleAds] transient query failure for ${normalizedCustomerId} (attempt ${attempts}/${preset.maxAttempts}) — retrying in ${delay}ms`,
      );
      await sleep(delay);
    }
  }

  try {
    for await (const row of stream) yield row;
  } catch (err) {
    throw classifyGoogleAdsError(err);
  }
}

/**
 * Buffer the full result set into an array. Throws a
 * `GoogleAdsRequestError` if the row count exceeds `maxBufferedRows`
 * (default 10_000) — prevents accidental OOM for callers that forgot to
 * use the streaming path.
 *
 * Classified as REQUEST (non-retryable) rather than TRANSIENT: a buffer
 * overflow is a caller-side config error — retrying hits the same cap.
 * The fix is either to raise `maxBufferedRows` or to switch to the
 * streaming `query()` iterator.
 */
export async function queryAll<T>(
  customerId: string,
  gaql: string,
  opts: QueryOptions = {},
  deps: QueryDeps = {},
): Promise<T[]> {
  const cap = opts.maxBufferedRows ?? 10_000;
  const rows: T[] = [];
  for await (const row of query<T>(customerId, gaql, opts, deps)) {
    rows.push(row);
    if (rows.length > cap) {
      throw new GoogleAdsRequestError(
        `queryAll exceeded maxBufferedRows=${cap}; use streaming query() instead`,
        { code: "BUFFER_OVERFLOW" },
      );
    }
  }
  return rows;
}
