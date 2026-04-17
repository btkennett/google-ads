import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MutateOperation } from "google-ads-api";
import {
  GoogleAdsAuthError,
  GoogleAdsCircuitOpenError,
  GoogleAdsRequestError,
  GoogleAdsTransientError,
} from "../src/errors.js";
import { dryRunMutate, executeMutateAtomic } from "../src/execute/index.js";
import { resetAllBreakers } from "../src/resilience/internal.js";
import type { GoogleAdsConfig, GoogleAdsCustomerId } from "../src/types.js";

const CUSTOMER_ID = "1234567890" as GoogleAdsCustomerId;

const BASE_CONFIG: GoogleAdsConfig = {
  developerToken: "dev",
  clientId: "cid",
  clientSecret: "csec",
  refreshToken: "rt",
  mccCustomerId: CUSTOMER_ID,
  loginCustomerId: CUSTOMER_ID,
  mode: "prod",
  activeCustomerId: CUSTOMER_ID,
  sandboxAllowlist: [],
};

const SAMPLE_OP: MutateOperation<{ name: string }> = {
  entity: "campaign_budget",
  operation: "create",
  resource: { name: "t" },
};

const SUCCESS_RESPONSE = {
  mutate_operation_responses: [
    {
      campaign_budget_result: {
        resource_name: "customers/1234567890/campaignBudgets/555",
      },
    },
  ],
} as never;

function buildClient(mutateResources: ReturnType<typeof vi.fn>) {
  return {
    config: BASE_CONFIG,
    raw: {} as never,
    mcc: {} as never,
    activeCustomer: {} as never,
    customer: () => ({ mutateResources } as never),
  };
}

beforeEach(() => {
  resetAllBreakers();
});

afterEach(() => {
  resetAllBreakers();
  vi.restoreAllMocks();
});

describe("executeMutateAtomic", () => {
  it("returns resource names + attempts=1 on happy path", async () => {
    const mutateResources = vi.fn().mockResolvedValue(SUCCESS_RESPONSE);
    const client = buildClient(mutateResources);
    const result = await executeMutateAtomic(CUSTOMER_ID, [SAMPLE_OP], undefined, {
      client,
      config: BASE_CONFIG,
      sleep: async () => undefined,
    });
    expect(result.resourceNames).toEqual([
      "customers/1234567890/campaignBudgets/555",
    ]);
    expect(result.attempts).toBe(1);
    expect(mutateResources).toHaveBeenCalledOnce();
    expect(mutateResources.mock.calls[0][1]).toEqual({
      partial_failure: false,
      validate_only: false,
    });
  });

  it("retries transient failures under API_RETRY", async () => {
    const mutateResources = vi
      .fn()
      .mockRejectedValueOnce(new Error("UNAVAILABLE: backend overloaded"))
      .mockResolvedValueOnce(SUCCESS_RESPONSE);
    const client = buildClient(mutateResources);
    const result = await executeMutateAtomic(CUSTOMER_ID, [SAMPLE_OP], undefined, {
      client,
      config: BASE_CONFIG,
      sleep: async () => undefined,
    });
    expect(result.attempts).toBe(2);
    expect(mutateResources).toHaveBeenCalledTimes(2);
  });

  it("throws GoogleAdsRequestError without retry on INVALID_ARGUMENT", async () => {
    const mutateResources = vi
      .fn()
      .mockRejectedValue(
        Object.assign(new Error("INVALID_ARGUMENT: bad field"), {
          errors: [{ error_code: { request_error: 1 }, message: "bad field" }],
        }),
      );
    const client = buildClient(mutateResources);
    await expect(
      executeMutateAtomic(CUSTOMER_ID, [SAMPLE_OP], undefined, {
        client,
        config: BASE_CONFIG,
        sleep: async () => undefined,
      }),
    ).rejects.toBeInstanceOf(GoogleAdsRequestError);
    expect(mutateResources).toHaveBeenCalledOnce();
  });

  it("throws GoogleAdsAuthError without retry on UNAUTHENTICATED", async () => {
    const mutateResources = vi
      .fn()
      .mockRejectedValue(new Error("UNAUTHENTICATED: token expired"));
    const client = buildClient(mutateResources);
    await expect(
      executeMutateAtomic(CUSTOMER_ID, [SAMPLE_OP], undefined, {
        client,
        config: BASE_CONFIG,
        sleep: async () => undefined,
      }),
    ).rejects.toBeInstanceOf(GoogleAdsAuthError);
    expect(mutateResources).toHaveBeenCalledOnce();
  });

  it("gives up after maxAttempts transient failures", async () => {
    const mutateResources = vi
      .fn()
      .mockRejectedValue(new Error("DEADLINE_EXCEEDED"));
    const client = buildClient(mutateResources);
    await expect(
      executeMutateAtomic(CUSTOMER_ID, [SAMPLE_OP], undefined, {
        client,
        config: BASE_CONFIG,
        retryPreset: {
          maxAttempts: 3,
          factor: 2,
          minTimeoutInMs: 1,
          maxTimeoutInMs: 2,
          randomize: false,
        },
        sleep: async () => undefined,
      }),
    ).rejects.toBeInstanceOf(GoogleAdsTransientError);
    expect(mutateResources).toHaveBeenCalledTimes(3);
  });

  it("rejects empty batches", async () => {
    await expect(
      executeMutateAtomic(CUSTOMER_ID, [], undefined, {
        client: buildClient(vi.fn()),
        config: BASE_CONFIG,
      }),
    ).rejects.toBeInstanceOf(GoogleAdsRequestError);
  });

  it("opens the circuit breaker after the configured threshold and isolates per-customer", async () => {
    const failingMutate = vi
      .fn()
      .mockRejectedValue(new Error("UNAVAILABLE"));
    const goodMutate = vi.fn().mockResolvedValue(SUCCESS_RESPONSE);

    const FAILING = "1111111111" as GoogleAdsCustomerId;
    const HEALTHY = "2222222222" as GoogleAdsCustomerId;

    const config: GoogleAdsConfig = {
      ...BASE_CONFIG,
      activeCustomerId: FAILING,
      sandboxAllowlist: [HEALTHY],
    };

    const client = {
      config,
      raw: {} as never,
      mcc: {} as never,
      activeCustomer: {} as never,
      customer: (id: string) =>
        ({
          mutateResources: id === FAILING ? failingMutate : goodMutate,
        } as never),
    };

    // Drive failing customer past threshold=2 with maxAttempts=1 (no retry).
    for (let i = 0; i < 3; i++) {
      await executeMutateAtomic(FAILING, [SAMPLE_OP], undefined, {
        client,
        config,
        breakerOverrides: { failureThreshold: 2, resetTimeoutMs: 60_000 },
        retryPreset: {
          maxAttempts: 1,
          factor: 2,
          minTimeoutInMs: 1,
          maxTimeoutInMs: 1,
          randomize: false,
        },
        sleep: async () => undefined,
      }).catch(() => undefined);
    }

    // Next call short-circuits with CIRCUIT_OPEN.
    await expect(
      executeMutateAtomic(FAILING, [SAMPLE_OP], undefined, {
        client,
        config,
        breakerOverrides: { failureThreshold: 2, resetTimeoutMs: 60_000 },
        sleep: async () => undefined,
      }),
    ).rejects.toBeInstanceOf(GoogleAdsCircuitOpenError);

    // Healthy customer still succeeds despite the other breaker being open.
    const ok = await executeMutateAtomic(HEALTHY, [SAMPLE_OP], undefined, {
      client,
      config,
      breakerOverrides: { failureThreshold: 2, resetTimeoutMs: 60_000 },
      sleep: async () => undefined,
    });
    expect(ok.resourceNames).toHaveLength(1);
  });
});

describe("dryRunMutate", () => {
  it("sets validate_only: true and does not retry", async () => {
    const mutateResources = vi
      .fn()
      .mockRejectedValueOnce(new Error("DEADLINE_EXCEEDED"));
    const client = buildClient(mutateResources);
    await expect(
      dryRunMutate(CUSTOMER_ID, [SAMPLE_OP], undefined, {
        client,
        config: BASE_CONFIG,
        sleep: async () => undefined,
      }),
    ).rejects.toBeInstanceOf(GoogleAdsTransientError);
    expect(mutateResources).toHaveBeenCalledOnce();
  });

  it("passes validate_only: true to the library", async () => {
    const mutateResources = vi.fn().mockResolvedValue(SUCCESS_RESPONSE);
    const client = buildClient(mutateResources);
    await dryRunMutate(CUSTOMER_ID, [SAMPLE_OP], undefined, {
      client,
      config: BASE_CONFIG,
      sleep: async () => undefined,
    });
    expect(mutateResources.mock.calls[0][1]).toEqual({
      partial_failure: false,
      validate_only: true,
    });
  });
});
