/**
 * Error taxonomy for @foundrynorth/google-ads.
 *
 * All errors thrown by this package extend GoogleAdsError. Classification
 * is discriminated by the `category` field so callers can route without
 * instanceof chains (which are fragile under bundling).
 *
 * Retry contract:
 *   TRANSIENT          — executor retries under API_RETRY preset
 *   REQUEST            — thrown immediately, no retry (fix the spec)
 *   AUTH               — thrown immediately, no retry (refresh token rot)
 *   CONFIG             — thrown at client construction, never retried
 *   SANDBOX_VIOLATION  — thrown before any network I/O
 *   CIRCUIT_OPEN       — short-circuited by per-customer breaker
 */

import type { GoogleAdsErrorCategory } from "./types.js";

export interface GoogleAdsErrorDetails {
  readonly code?: string;
  readonly requestId?: string;
  readonly failedOperationIndex?: number;
  readonly fieldPath?: string;
  /**
   * Best-effort raw dump of `errors.GoogleAdsFailure#errors` — each entry
   * typed loosely because the upstream proto shape differs across API
   * versions. Callers that need typed access should inspect the library
   * `errors.GoogleAdsFailure` via `cause`.
   */
  readonly googleAdsErrors?: readonly unknown[];
}

export class GoogleAdsError extends Error {
  public readonly category: GoogleAdsErrorCategory;
  public readonly details: GoogleAdsErrorDetails;
  public override readonly cause?: unknown;

  constructor(
    message: string,
    category: GoogleAdsErrorCategory,
    details: GoogleAdsErrorDetails = {},
    cause?: unknown,
  ) {
    super(message);
    this.name = "GoogleAdsError";
    this.category = category;
    this.details = details;
    this.cause = cause;
    // Trim the constructor frame from the stack so the first frame points
    // at the throw site. V8-only (Node); guarded for environments that
    // lack it (e.g. some bundler/test shims). `new.target` passes the
    // concrete subclass so chained subclass constructors don't stack up.
    if (typeof Error.captureStackTrace === "function") {
      Error.captureStackTrace(this, new.target);
    }
  }
}

export class GoogleAdsConfigError extends GoogleAdsError {
  constructor(message: string, details?: GoogleAdsErrorDetails, cause?: unknown) {
    super(message, "CONFIG", details, cause);
    this.name = "GoogleAdsConfigError";
  }
}

export class GoogleAdsAuthError extends GoogleAdsError {
  constructor(message: string, details?: GoogleAdsErrorDetails, cause?: unknown) {
    super(message, "AUTH", details, cause);
    this.name = "GoogleAdsAuthError";
  }
}

export class GoogleAdsRequestError extends GoogleAdsError {
  constructor(message: string, details?: GoogleAdsErrorDetails, cause?: unknown) {
    super(message, "REQUEST", details, cause);
    this.name = "GoogleAdsRequestError";
  }
}

export class GoogleAdsTransientError extends GoogleAdsError {
  constructor(message: string, details?: GoogleAdsErrorDetails, cause?: unknown) {
    super(message, "TRANSIENT", details, cause);
    this.name = "GoogleAdsTransientError";
  }
}

export class GoogleAdsSandboxViolation extends GoogleAdsError {
  constructor(message: string, details?: GoogleAdsErrorDetails, cause?: unknown) {
    super(message, "SANDBOX_VIOLATION", details, cause);
    this.name = "GoogleAdsSandboxViolation";
  }
}

export class GoogleAdsCircuitOpenError extends GoogleAdsError {
  constructor(message: string, details?: GoogleAdsErrorDetails, cause?: unknown) {
    super(message, "CIRCUIT_OPEN", details, cause);
    this.name = "GoogleAdsCircuitOpenError";
  }
}
