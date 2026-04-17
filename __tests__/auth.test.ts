import { afterEach, describe, expect, it } from "vitest";
import {
  clearGoogleAdsClientCache,
  createGoogleAdsClient,
  normalizeCustomerId,
  readGoogleAdsEnv,
  resolveActiveCustomerId,
} from "../src/auth/index.js";
import {
  GoogleAdsConfigError,
  GoogleAdsSandboxViolation,
} from "../src/errors.js";

const VALID_ENV = {
  GOOGLE_ADS_DEVELOPER_TOKEN: "dev-token-123",
  GOOGLE_ADS_CLIENT_ID: "client-id",
  GOOGLE_ADS_CLIENT_SECRET: "client-secret",
  GOOGLE_ADS_REFRESH_TOKEN: "refresh-token",
  GOOGLE_ADS_MCC_CUSTOMER_ID: "1234567890",
  GOOGLE_ADS_MODE: "sandbox" as const,
  GOOGLE_ADS_CUSTOMER_ID_SANDBOX: "1234567890",
  GOOGLE_ADS_CUSTOMER_ID_PROD: "9876543210",
} satisfies NodeJS.ProcessEnv;

afterEach(() => {
  clearGoogleAdsClientCache();
});

describe("normalizeCustomerId", () => {
  it("strips dashes", () => {
    expect(normalizeCustomerId("123-456-7890")).toBe("1234567890");
  });
  it("strips whitespace", () => {
    expect(normalizeCustomerId(" 1234567890 ")).toBe("1234567890");
  });
  it("rejects non-10-digit", () => {
    expect(() => normalizeCustomerId("12345")).toThrow(GoogleAdsConfigError);
  });
  it("rejects non-numeric", () => {
    expect(() => normalizeCustomerId("abcdefghij")).toThrow(GoogleAdsConfigError);
  });
});

describe("readGoogleAdsEnv", () => {
  it("returns a fully resolved config for sandbox mode", () => {
    const config = readGoogleAdsEnv({ env: VALID_ENV });
    expect(config.mode).toBe("sandbox");
    expect(config.mccCustomerId).toBe("1234567890");
    expect(config.loginCustomerId).toBe("1234567890");
    expect(config.activeCustomerId).toBe("1234567890");
    expect(config.sandboxAllowlist).toEqual([]);
  });

  it("throws with the exact missing env key name", () => {
    const env = { ...VALID_ENV } as Record<string, string | undefined>;
    delete env.GOOGLE_ADS_DEVELOPER_TOKEN;
    expect(() => readGoogleAdsEnv({ env })).toThrowError(
      /GOOGLE_ADS_DEVELOPER_TOKEN/,
    );
  });

  it("throws when GOOGLE_ADS_MODE is neither sandbox nor prod", () => {
    expect(() =>
      readGoogleAdsEnv({
        env: { ...VALID_ENV, GOOGLE_ADS_MODE: "live" },
      }),
    ).toThrowError(/sandbox.*prod/);
  });

  it("requires GOOGLE_ADS_CUSTOMER_ID_SANDBOX when mode=sandbox", () => {
    const env = { ...VALID_ENV } as Record<string, string | undefined>;
    delete env.GOOGLE_ADS_CUSTOMER_ID_SANDBOX;
    expect(() => readGoogleAdsEnv({ env })).toThrowError(
      /GOOGLE_ADS_CUSTOMER_ID_SANDBOX/,
    );
  });

  it("requires GOOGLE_ADS_CUSTOMER_ID_PROD when mode=prod", () => {
    const env = { ...VALID_ENV, GOOGLE_ADS_MODE: "prod" } as Record<
      string,
      string | undefined
    >;
    delete env.GOOGLE_ADS_CUSTOMER_ID_PROD;
    expect(() => readGoogleAdsEnv({ env })).toThrowError(
      /GOOGLE_ADS_CUSTOMER_ID_PROD/,
    );
  });

  it("parses GOOGLE_ADS_SANDBOX_ALLOWLIST as comma-separated", () => {
    const config = readGoogleAdsEnv({
      env: {
        ...VALID_ENV,
        GOOGLE_ADS_SANDBOX_ALLOWLIST: "1111111111, 222-222-2222",
      },
    });
    expect(config.sandboxAllowlist).toEqual(["1111111111", "2222222222"]);
  });

  it("falls back login_customer_id to mcc when unset", () => {
    const config = readGoogleAdsEnv({ env: VALID_ENV });
    expect(config.loginCustomerId).toBe(config.mccCustomerId);
  });

  it("uses GOOGLE_ADS_LOGIN_CUSTOMER_ID when set", () => {
    const config = readGoogleAdsEnv({
      env: { ...VALID_ENV, GOOGLE_ADS_LOGIN_CUSTOMER_ID: "5555555555" },
    });
    expect(config.loginCustomerId).toBe("5555555555");
  });
});

describe("createGoogleAdsClient", () => {
  it("caches the client on identical config", () => {
    const a = createGoogleAdsClient({ env: VALID_ENV });
    const b = createGoogleAdsClient({ env: VALID_ENV });
    expect(a.raw).toBe(b.raw);
  });

  it("rebuilds when config changes", () => {
    const a = createGoogleAdsClient({ env: VALID_ENV });
    const b = createGoogleAdsClient({
      env: { ...VALID_ENV, GOOGLE_ADS_CLIENT_ID: "different" },
    });
    expect(a.raw).not.toBe(b.raw);
  });

  it("clearGoogleAdsClientCache forces rebuild", () => {
    const a = createGoogleAdsClient({ env: VALID_ENV });
    clearGoogleAdsClientCache();
    const b = createGoogleAdsClient({ env: VALID_ENV });
    expect(a.raw).not.toBe(b.raw);
  });

  it("rejects prod customer IDs in sandbox mode via customer()", () => {
    const client = createGoogleAdsClient({ env: VALID_ENV });
    expect(() => client.customer("9876543210")).toThrow(GoogleAdsSandboxViolation);
  });

  it("permits prod customer IDs when mode=prod", () => {
    const client = createGoogleAdsClient({
      env: { ...VALID_ENV, GOOGLE_ADS_MODE: "prod" },
    });
    expect(() => client.customer("9876543210")).not.toThrow();
  });
});

describe("resolveActiveCustomerId", () => {
  it("returns config.activeCustomerId when requested is undefined", () => {
    const config = readGoogleAdsEnv({ env: VALID_ENV });
    expect(resolveActiveCustomerId(config)).toBe(config.activeCustomerId);
  });
  it("normalizes and validates a caller-supplied ID", () => {
    const config = readGoogleAdsEnv({ env: VALID_ENV });
    expect(resolveActiveCustomerId(config, "123-456-7890")).toBe("1234567890");
  });
  it("throws if a prod ID is passed while mode=sandbox", () => {
    const config = readGoogleAdsEnv({ env: VALID_ENV });
    expect(() => resolveActiveCustomerId(config, "9876543210")).toThrow(
      GoogleAdsSandboxViolation,
    );
  });
});
