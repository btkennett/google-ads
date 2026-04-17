import { describe, expect, it } from "vitest";
import { classifyGoogleAdsError } from "../src/resilience/internal.js";
import {
  GoogleAdsAuthError,
  GoogleAdsError,
  GoogleAdsRequestError,
  GoogleAdsTransientError,
} from "../src/errors.js";

/**
 * Branch coverage for `classifyGoogleAdsError`.
 *
 * Every token string in the internal TRANSIENT_TOKENS + AUTH_TOKENS lists
 * must route to the correct error class. The classifier uses case-folded
 * substring matching on the combined message + JSON-serialized error, so
 * each case here supplies the token inside an Error message and asserts
 * the resulting class, category, and retryability.
 *
 * If a token is added/removed from the classifier, update this table —
 * each token is pinned to exactly one expected class.
 */

type Expected = {
  readonly token: string;
  readonly cls: typeof GoogleAdsError;
  readonly category: "TRANSIENT" | "AUTH" | "REQUEST";
  readonly transient: boolean;
};

const TRANSIENT_CASES: readonly Expected[] = [
  { token: "DEADLINE_EXCEEDED", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "UNAVAILABLE", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "INTERNAL", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "ABORTED", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "RESOURCE_EXHAUSTED", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "RESOURCE_TEMPORARILY_UNAVAILABLE", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "RATE_EXCEEDED", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "QUOTA_ERROR", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "TRANSIENT_ERROR", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
  { token: "CONCURRENT_MODIFICATION", cls: GoogleAdsTransientError, category: "TRANSIENT", transient: true },
];

// AUTH tokens are matched BEFORE transient tokens in the classifier, so a
// message containing both would be AUTH. Each token here is isolated.
//
// Note on USER_PERMISSION_DENIED: the classifier substring-matches the
// combined message, so the string "USER_PERMISSION_DENIED" is ALSO matched
// by the shorter "PERMISSION_DENIED" token that appears earlier in the
// list. Both paths route to AUTH, so the branch still has meaningful
// coverage (it proves USER_PERMISSION_DENIED is an AUTH classification).
const AUTH_CASES: readonly Expected[] = [
  { token: "UNAUTHENTICATED", cls: GoogleAdsAuthError, category: "AUTH", transient: false },
  { token: "PERMISSION_DENIED", cls: GoogleAdsAuthError, category: "AUTH", transient: false },
  { token: "USER_PERMISSION_DENIED", cls: GoogleAdsAuthError, category: "AUTH", transient: false },
  { token: "DEVELOPER_TOKEN", cls: GoogleAdsAuthError, category: "AUTH", transient: false },
  { token: "INVALID_CREDENTIALS", cls: GoogleAdsAuthError, category: "AUTH", transient: false },
  { token: "OAUTH_TOKEN", cls: GoogleAdsAuthError, category: "AUTH", transient: false },
  { token: "CUSTOMER_NOT_ENABLED", cls: GoogleAdsAuthError, category: "AUTH", transient: false },
];

// Tokens not in either list should fall through to REQUEST (non-retryable
// caller bug). These are called out in classifier comments:
// INVALID_ARGUMENT, FAILED_PRECONDITION, NOT_FOUND.
const REQUEST_CASES: readonly Expected[] = [
  { token: "INVALID_ARGUMENT", cls: GoogleAdsRequestError, category: "REQUEST", transient: false },
  { token: "FAILED_PRECONDITION", cls: GoogleAdsRequestError, category: "REQUEST", transient: false },
  { token: "NOT_FOUND", cls: GoogleAdsRequestError, category: "REQUEST", transient: false },
];

describe("classifyGoogleAdsError — transient tokens", () => {
  for (const { token, cls, category, transient } of TRANSIENT_CASES) {
    it(`routes ${token} to GoogleAdsTransientError`, () => {
      const classified = classifyGoogleAdsError(new Error(`${token}: upstream`));
      expect(classified).toBeInstanceOf(cls);
      expect(classified.category).toBe(category);
      expect(classified instanceof GoogleAdsTransientError).toBe(transient);
    });
  }
});

describe("classifyGoogleAdsError — auth tokens", () => {
  for (const { token, cls, category, transient } of AUTH_CASES) {
    it(`routes ${token} to GoogleAdsAuthError`, () => {
      const classified = classifyGoogleAdsError(new Error(`${token}: credential failure`));
      expect(classified).toBeInstanceOf(cls);
      expect(classified.category).toBe(category);
      expect(classified instanceof GoogleAdsTransientError).toBe(transient);
    });
  }
});

describe("classifyGoogleAdsError — request tokens (non-retryable)", () => {
  for (const { token, cls, category, transient } of REQUEST_CASES) {
    it(`routes ${token} to GoogleAdsRequestError`, () => {
      const classified = classifyGoogleAdsError(new Error(`${token}: caller bug`));
      expect(classified).toBeInstanceOf(cls);
      expect(classified.category).toBe(category);
      expect(classified instanceof GoogleAdsTransientError).toBe(transient);
    });
  }
});

describe("classifyGoogleAdsError — edge cases", () => {
  it("passes through an existing GoogleAdsError without reclassifying", () => {
    const original = new GoogleAdsRequestError("already classified");
    expect(classifyGoogleAdsError(original)).toBe(original);
  });

  it("routes AUTH before TRANSIENT when both tokens appear", () => {
    // Auth check runs first, so a message mentioning both should surface
    // as AUTH — easier to diagnose upstream.
    const classified = classifyGoogleAdsError(
      new Error("UNAUTHENTICATED + UNAVAILABLE"),
    );
    expect(classified).toBeInstanceOf(GoogleAdsAuthError);
  });

  it("falls through to REQUEST for unknown tokens", () => {
    const classified = classifyGoogleAdsError(new Error("some random failure"));
    expect(classified).toBeInstanceOf(GoogleAdsRequestError);
    expect(classified.category).toBe("REQUEST");
  });

  it("handles non-Error thrown values", () => {
    const classified = classifyGoogleAdsError("UNAVAILABLE");
    expect(classified).toBeInstanceOf(GoogleAdsTransientError);
  });

  it("extracts googleAdsErrors array from library failure shape", () => {
    const libFailure = Object.assign(new Error("INVALID_ARGUMENT: bad field"), {
      errors: [{ error_code: { request_error: 1 }, message: "bad field" }],
    });
    const classified = classifyGoogleAdsError(libFailure);
    expect(classified).toBeInstanceOf(GoogleAdsRequestError);
    expect(classified.details.googleAdsErrors).toHaveLength(1);
  });
});
