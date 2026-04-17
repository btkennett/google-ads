/**
 * Google Ads API client configuration + construction.
 *
 * Reads strongly-typed configuration from environment variables (or explicit
 * overrides), validates shape, enforces mode/customer-id pairing, and
 * constructs a cached `GoogleAdsApi` client. Fails closed — there is no
 * "disabled" no-op mode. When credentials are missing, `readGoogleAdsEnv`
 * throws a `GoogleAdsConfigError` with the exact missing key so the calling
 * Trigger task can surface the remediation path in its first run log.
 */

import { GoogleAdsApi, type Customer } from "google-ads-api";
import type {
  GoogleAdsConfig,
  GoogleAdsCustomerId,
  GoogleAdsMode,
} from "../types.js";
import {
  GoogleAdsAuthError,
  GoogleAdsConfigError,
  GoogleAdsSandboxViolation,
} from "../errors.js";

const CUSTOMER_ID_PATTERN = /^\d{10}$/;

/**
 * Strip dashes/whitespace from a customer ID and validate shape (10 digits).
 * Returns a branded string ready to pass to the library.
 */
export function normalizeCustomerId(raw: string): GoogleAdsCustomerId {
  const cleaned = raw.replace(/[\s-]/g, "");
  if (!CUSTOMER_ID_PATTERN.test(cleaned)) {
    throw new GoogleAdsConfigError(
      `Invalid Google Ads customer ID: expected 10 digits, got "${raw}"`,
    );
  }
  return cleaned as GoogleAdsCustomerId;
}

function parseAllowlist(raw: string | undefined): readonly GoogleAdsCustomerId[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v.length > 0)
    .map((v) => normalizeCustomerId(v));
}

function requireEnv(key: string, value: string | undefined): string {
  if (value === undefined || value.trim().length === 0) {
    throw new GoogleAdsConfigError(
      `Missing required env var: ${key}. Google Ads publishing is unavailable until every credential is set.`,
      { code: "ENV_MISSING", fieldPath: key },
    );
  }
  return value.trim();
}

export interface ReadGoogleAdsEnvOptions {
  readonly env?: NodeJS.ProcessEnv;
  readonly overrides?: Partial<{
    developerToken: string;
    clientId: string;
    clientSecret: string;
    refreshToken: string;
    mccCustomerId: string;
    loginCustomerId: string;
    mode: GoogleAdsMode;
    activeCustomerId: string;
    sandboxAllowlist: string;
  }>;
}

/**
 * Read + validate environment-backed configuration. Never returns null — on
 * any missing required key this throws `GoogleAdsConfigError`.
 */
export function readGoogleAdsEnv(opts: ReadGoogleAdsEnvOptions = {}): GoogleAdsConfig {
  const env = opts.env ?? process.env;
  const o = opts.overrides ?? {};

  const developerToken = requireEnv(
    "GOOGLE_ADS_DEVELOPER_TOKEN",
    o.developerToken ?? env.GOOGLE_ADS_DEVELOPER_TOKEN,
  );
  const clientId = requireEnv(
    "GOOGLE_ADS_CLIENT_ID",
    o.clientId ?? env.GOOGLE_ADS_CLIENT_ID,
  );
  const clientSecret = requireEnv(
    "GOOGLE_ADS_CLIENT_SECRET",
    o.clientSecret ?? env.GOOGLE_ADS_CLIENT_SECRET,
  );
  const refreshToken = requireEnv(
    "GOOGLE_ADS_REFRESH_TOKEN",
    o.refreshToken ?? env.GOOGLE_ADS_REFRESH_TOKEN,
  );

  const mccRaw = requireEnv(
    "GOOGLE_ADS_MCC_CUSTOMER_ID",
    o.mccCustomerId ?? env.GOOGLE_ADS_MCC_CUSTOMER_ID,
  );
  const mccCustomerId = normalizeCustomerId(mccRaw);

  const loginRaw = o.loginCustomerId ?? env.GOOGLE_ADS_LOGIN_CUSTOMER_ID ?? mccRaw;
  const loginCustomerId = normalizeCustomerId(loginRaw);

  const modeRaw = (o.mode ?? env.GOOGLE_ADS_MODE ?? "sandbox").toLowerCase();
  if (modeRaw !== "sandbox" && modeRaw !== "prod") {
    throw new GoogleAdsConfigError(
      `GOOGLE_ADS_MODE must be "sandbox" or "prod", got "${modeRaw}"`,
      { code: "MODE_INVALID", fieldPath: "GOOGLE_ADS_MODE" },
    );
  }
  const mode = modeRaw as GoogleAdsMode;

  const activeRaw =
    o.activeCustomerId ??
    (mode === "sandbox"
      ? env.GOOGLE_ADS_CUSTOMER_ID_SANDBOX
      : env.GOOGLE_ADS_CUSTOMER_ID_PROD);
  if (!activeRaw || activeRaw.trim().length === 0) {
    const missingKey =
      mode === "sandbox"
        ? "GOOGLE_ADS_CUSTOMER_ID_SANDBOX"
        : "GOOGLE_ADS_CUSTOMER_ID_PROD";
    throw new GoogleAdsConfigError(
      `Missing required env var: ${missingKey} (required when GOOGLE_ADS_MODE=${mode})`,
      { code: "ENV_MISSING", fieldPath: missingKey },
    );
  }
  const activeCustomerId = normalizeCustomerId(activeRaw);

  const sandboxAllowlist = parseAllowlist(
    o.sandboxAllowlist ?? env.GOOGLE_ADS_SANDBOX_ALLOWLIST,
  );

  return {
    developerToken,
    clientId,
    clientSecret,
    refreshToken,
    mccCustomerId,
    loginCustomerId,
    mode,
    activeCustomerId,
    sandboxAllowlist,
  };
}

// ------- client cache ------------------------------------------------------

interface CachedClient {
  readonly fingerprint: string;
  readonly client: GoogleAdsApi;
  readonly config: GoogleAdsConfig;
}

let cached: CachedClient | null = null;

function fingerprintConfig(config: GoogleAdsConfig): string {
  // Non-secret fingerprint: sufficient to detect config changes, never
  // includes the refresh token or client secret verbatim.
  return [
    config.developerToken.slice(0, 6),
    config.clientId,
    config.mccCustomerId,
    config.loginCustomerId,
    config.mode,
    config.activeCustomerId,
  ].join("|");
}

export function clearGoogleAdsClientCache(): void {
  cached = null;
}

/**
 * Construct (or return cached) Google Ads API client + typed customer
 * accessors. The shape returned is the one fn-v2's Trigger task will use.
 *
 * `customer(id)` asserts sandbox safety so a misrouted prod ID in sandbox
 * mode throws before any network I/O.
 */
export function createGoogleAdsClient(
  configOrOpts?: GoogleAdsConfig | ReadGoogleAdsEnvOptions,
): {
  readonly config: GoogleAdsConfig;
  readonly raw: GoogleAdsApi;
  readonly mcc: Customer;
  readonly activeCustomer: Customer;
  customer(customerId: string, loginCustomerId?: string): Customer;
} {
  const config = isConfig(configOrOpts)
    ? configOrOpts
    : readGoogleAdsEnv(configOrOpts);

  const fp = fingerprintConfig(config);
  if (cached && cached.fingerprint === fp) {
    return wrap(cached.client, cached.config);
  }

  let client: GoogleAdsApi;
  try {
    client = new GoogleAdsApi({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      developer_token: config.developerToken,
    });
  } catch (err) {
    throw new GoogleAdsAuthError(
      "Failed to construct GoogleAdsApi client",
      { code: "CLIENT_CONSTRUCTION" },
      err,
    );
  }

  cached = { fingerprint: fp, client, config };
  return wrap(client, config);
}

function isConfig(v: unknown): v is GoogleAdsConfig {
  return (
    v !== null &&
    typeof v === "object" &&
    "developerToken" in v &&
    "clientId" in v &&
    "activeCustomerId" in v
  );
}

function wrap(
  client: GoogleAdsApi,
  config: GoogleAdsConfig,
): ReturnType<typeof createGoogleAdsClient> {
  const customer = (customerId: string, loginCustomerId?: string): Customer => {
    const normalized = normalizeCustomerId(customerId);
    assertSandboxMembership(normalized, config);
    return client.Customer({
      customer_id: normalized,
      refresh_token: config.refreshToken,
      login_customer_id: loginCustomerId
        ? normalizeCustomerId(loginCustomerId)
        : config.loginCustomerId,
    });
  };

  const mcc = client.Customer({
    customer_id: config.mccCustomerId,
    refresh_token: config.refreshToken,
    login_customer_id: config.loginCustomerId,
  });

  const activeCustomer = customer(config.activeCustomerId);

  return { config, raw: client, mcc, activeCustomer, customer };
}

function assertSandboxMembership(
  customerId: GoogleAdsCustomerId,
  config: GoogleAdsConfig,
): void {
  if (config.mode === "prod") return;
  if (customerId === config.activeCustomerId) return;
  if (config.sandboxAllowlist.includes(customerId)) return;
  throw new GoogleAdsSandboxViolation(
    `Customer ID ${customerId} is not allowed in sandbox mode. ` +
      `Add it to GOOGLE_ADS_SANDBOX_ALLOWLIST or switch GOOGLE_ADS_MODE=prod.`,
    { code: "SANDBOX_CUSTOMER_NOT_ALLOWED", fieldPath: "GOOGLE_ADS_CUSTOMER_ID" },
  );
}

/**
 * Resolve the active customer ID for a request. If `requested` is omitted,
 * returns `config.activeCustomerId`. If present, validates it against
 * sandbox membership — prevents dev mistakes where a prod ID is passed
 * while mode=sandbox.
 */
export function resolveActiveCustomerId(
  config: GoogleAdsConfig,
  requested?: string,
): GoogleAdsCustomerId {
  if (requested === undefined) return config.activeCustomerId;
  const normalized = normalizeCustomerId(requested);
  assertSandboxMembership(normalized, config);
  return normalized;
}

