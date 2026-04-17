/**
 * Per-customer circuit breaker registry + shared retry classifier.
 *
 * One breaker per Google Ads customer ID prevents one exhausted customer
 * (e.g. quota saturated, auth revoked) from blocking mutate traffic on
 * unrelated customers. Breakers are lazily constructed on first use and
 * cached for the process lifetime; `resetAllBreakers()` is provided for
 * test isolation.
 */

import { CircuitBreaker, CircuitBreakerError } from "@foundrynorth/core/resilience";
import {
  GoogleAdsAuthError,
  GoogleAdsCircuitOpenError,
  GoogleAdsError,
  GoogleAdsRequestError,
  GoogleAdsTransientError,
} from "../errors.js";

const breakers = new Map<string, CircuitBreaker>();

export interface BreakerOptionOverrides {
  readonly failureThreshold?: number;
  readonly resetTimeoutMs?: number;
  readonly monitoringWindowMs?: number;
}

const DEFAULT_FAILURE_THRESHOLD = 5;
const DEFAULT_RESET_TIMEOUT_MS = 60_000;
const DEFAULT_MONITORING_WINDOW_MS = 300_000;

/**
 * Return the circuit breaker keyed on the customer ID. Constructs on first
 * call with sensible defaults; subsequent calls return the cached instance.
 * Option overrides only apply at first construction — after that, the
 * breaker's config is fixed for the process.
 */
export function getBreakerForCustomer(
  customerId: string,
  overrides: BreakerOptionOverrides = {},
): CircuitBreaker {
  const existing = breakers.get(customerId);
  if (existing) return existing;

  const breaker = new CircuitBreaker({
    name: `google-ads:${customerId}`,
    failureThreshold: overrides.failureThreshold ?? DEFAULT_FAILURE_THRESHOLD,
    resetTimeout: overrides.resetTimeoutMs ?? DEFAULT_RESET_TIMEOUT_MS,
    monitoringWindow:
      overrides.monitoringWindowMs ?? DEFAULT_MONITORING_WINDOW_MS,
  });
  breakers.set(customerId, breaker);
  return breaker;
}

/** Drop every cached breaker. Intended for tests. */
export function resetAllBreakers(): void {
  breakers.clear();
}

/** Number of registered breakers — useful for observability assertions. */
export function breakerCount(): number {
  return breakers.size;
}

// -------- retry classification --------------------------------------------

/**
 * Strings in Google Ads API error responses that signal a *transient*
 * failure worth retrying. These are matched against the JSON-serialized
 * error (the upstream library surfaces `errors.GoogleAdsFailure#errors`
 * with an `error_code` tagged-union whose key names correspond to
 * distinct enums). We match on the enum value, not the key, because the
 * keys change shape between "quota_error" vs "rate_exceeded_error" etc.
 *
 * See:
 * https://developers.google.com/google-ads/api/docs/best-practices/error-types
 */
const TRANSIENT_TOKENS: readonly string[] = [
  "DEADLINE_EXCEEDED",
  "UNAVAILABLE",
  "INTERNAL",
  "ABORTED",
  "RESOURCE_EXHAUSTED",
  "RESOURCE_TEMPORARILY_UNAVAILABLE",
  "RATE_EXCEEDED",
  "QUOTA_ERROR",
  "TRANSIENT_ERROR",
  "CONCURRENT_MODIFICATION",
];

const AUTH_TOKENS: readonly string[] = [
  "UNAUTHENTICATED",
  "PERMISSION_DENIED",
  "USER_PERMISSION_DENIED",
  "DEVELOPER_TOKEN",
  "INVALID_CREDENTIALS",
  "OAUTH_TOKEN",
  "CUSTOMER_NOT_ENABLED",
];

/**
 * Classify a raw error thrown by `google-ads-api` into our taxonomy. The
 * upstream library throws either a native `Error` (network, timeout) or a
 * `errors.GoogleAdsFailure` whose `errors[i].error_code` disambiguates.
 */
export function classifyGoogleAdsError(err: unknown): GoogleAdsError {
  if (err instanceof GoogleAdsError) return err;

  const native = err as Error | undefined;
  const message = native?.message ?? String(err);
  const serialized = safeSerialize(err);
  const combined = `${message}\n${serialized}`.toUpperCase();

  const googleAdsErrors = extractGoogleAdsErrors(err);

  if (AUTH_TOKENS.some((t) => combined.includes(t))) {
    return new GoogleAdsAuthError(
      `Google Ads auth failure: ${message || "unauthenticated"}`,
      { code: "AUTH", googleAdsErrors },
      err,
    );
  }

  if (TRANSIENT_TOKENS.some((t) => combined.includes(t))) {
    return new GoogleAdsTransientError(
      `Google Ads transient failure: ${message}`,
      { code: "TRANSIENT", googleAdsErrors },
      err,
    );
  }

  // Everything else — INVALID_ARGUMENT, FAILED_PRECONDITION, NOT_FOUND,
  // malformed GAQL — is a non-retryable caller bug.
  return new GoogleAdsRequestError(
    `Google Ads request failure: ${message}`,
    { code: "REQUEST", googleAdsErrors },
    err,
  );
}

function safeSerialize(err: unknown): string {
  try {
    return JSON.stringify(err, (_k, v) => {
      if (typeof v === "bigint") return v.toString();
      return v;
    });
  } catch {
    return "";
  }
}

function extractGoogleAdsErrors(err: unknown): readonly unknown[] | undefined {
  if (err && typeof err === "object" && "errors" in err) {
    const arr = (err as { errors?: unknown }).errors;
    if (Array.isArray(arr)) return arr;
  }
  return undefined;
}

/**
 * Wrap `CircuitBreaker.execute` so CircuitBreakerError becomes our own
 * taxonomy and the inner error is still classified on the path out.
 */
export async function runThroughBreaker<T>(
  breaker: CircuitBreaker,
  customerId: string,
  fn: () => Promise<T>,
): Promise<T> {
  try {
    return await breaker.execute(fn);
  } catch (err) {
    if (err instanceof CircuitBreakerError) {
      throw new GoogleAdsCircuitOpenError(
        `Circuit breaker open for google-ads:${customerId}`,
        { code: err.code },
        err,
      );
    }
    throw classifyGoogleAdsError(err);
  }
}
