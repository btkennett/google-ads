import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { query, queryAll } from "../src/query/index.js";
import { GoogleAdsRequestError } from "../src/errors.js";
import { resetAllBreakers } from "../src/resilience/internal.js";
import type { GoogleAdsConfig, GoogleAdsCustomerId } from "../src/types.js";

const CUSTOMER_ID = "1234567890" as GoogleAdsCustomerId;

const CONFIG: GoogleAdsConfig = {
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

function makeStream<T>(rows: T[]): AsyncGenerator<T> {
  return (async function* () {
    for (const row of rows) yield row;
  })();
}

function buildClient(queryStream: ReturnType<typeof vi.fn>) {
  return {
    config: CONFIG,
    raw: {} as never,
    mcc: {} as never,
    activeCustomer: {} as never,
    customer: () => ({ queryStream } as never),
  };
}

beforeEach(() => resetAllBreakers());
afterEach(() => {
  resetAllBreakers();
  vi.restoreAllMocks();
});

describe("query", () => {
  it("yields each row from the upstream stream", async () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const queryStream = vi.fn(() => makeStream(rows));
    const client = buildClient(queryStream);
    const collected: typeof rows = [];
    for await (const row of query<{ id: number }>(
      CUSTOMER_ID,
      "SELECT campaign.id FROM campaign",
      undefined,
      { client, config: CONFIG, sleep: async () => undefined },
    )) {
      collected.push(row);
    }
    expect(collected).toEqual(rows);
    expect(queryStream).toHaveBeenCalledOnce();
  });

  it("retries the stream start on transient errors", async () => {
    const rows = [{ id: 1 }];
    const queryStream = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error("UNAVAILABLE");
      })
      .mockImplementationOnce(() => makeStream(rows));
    const client = buildClient(queryStream);
    const collected: { id: number }[] = [];
    for await (const row of query<{ id: number }>(
      CUSTOMER_ID,
      "SELECT campaign.id FROM campaign",
      undefined,
      {
        client,
        config: CONFIG,
        retryPreset: {
          maxAttempts: 3,
          factor: 2,
          minTimeoutInMs: 1,
          maxTimeoutInMs: 2,
          randomize: false,
        },
        sleep: async () => undefined,
      },
    )) {
      collected.push(row);
    }
    expect(collected).toEqual(rows);
    expect(queryStream).toHaveBeenCalledTimes(2);
  });

  it("does not retry INVALID_ARGUMENT", async () => {
    const queryStream = vi.fn().mockImplementation(() => {
      throw new Error("INVALID_ARGUMENT: bad query");
    });
    const client = buildClient(queryStream);
    await expect(async () => {
      for await (const _ of query<unknown>(
        CUSTOMER_ID,
        "SELECT campaign.bad FROM campaign",
        undefined,
        { client, config: CONFIG, sleep: async () => undefined },
      )) {
        void _;
      }
    }).rejects.toBeInstanceOf(GoogleAdsRequestError);
    expect(queryStream).toHaveBeenCalledOnce();
  });
});

describe("queryAll", () => {
  it("buffers every row", async () => {
    const rows = [{ id: 1 }, { id: 2 }];
    const queryStream = vi.fn(() => makeStream(rows));
    const client = buildClient(queryStream);
    const result = await queryAll<{ id: number }>(
      CUSTOMER_ID,
      "SELECT campaign.id FROM campaign",
      undefined,
      { client, config: CONFIG, sleep: async () => undefined },
    );
    expect(result).toEqual(rows);
  });

  it("throws when maxBufferedRows is exceeded", async () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const queryStream = vi.fn(() => makeStream(rows));
    const client = buildClient(queryStream);
    await expect(
      queryAll<{ id: number }>(
        CUSTOMER_ID,
        "SELECT campaign.id FROM campaign",
        { maxBufferedRows: 2 },
        { client, config: CONFIG, sleep: async () => undefined },
      ),
    ).rejects.toBeInstanceOf(GoogleAdsRequestError);
  });

  it("surfaces BUFFER_OVERFLOW with a non-retryable REQUEST category", async () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const queryStream = vi.fn(() => makeStream(rows));
    const client = buildClient(queryStream);
    try {
      await queryAll<{ id: number }>(
        CUSTOMER_ID,
        "SELECT campaign.id FROM campaign",
        { maxBufferedRows: 2 },
        { client, config: CONFIG, sleep: async () => undefined },
      );
      expect.fail("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(GoogleAdsRequestError);
      expect((err as GoogleAdsRequestError).category).toBe("REQUEST");
      expect((err as GoogleAdsRequestError).details.code).toBe(
        "BUFFER_OVERFLOW",
      );
    }
  });
});
