/**
 * Gated integration test — runs only when GOOGLE_ADS_DEVELOPER_TOKEN is
 * set. Proves that the library can reach the real MCC with the provided
 * credentials. No mutations; read-only proof of life.
 */

import { describe, expect, it } from "vitest";
import { createGoogleAdsClient } from "../../src/auth/index.js";

describe.skipIf(!process.env.GOOGLE_ADS_DEVELOPER_TOKEN)(
  "google-ads real-credentials auth",
  () => {
    it("lists accessible customers via the real MCC", async () => {
      const client = createGoogleAdsClient();
      const response = await client.raw.listAccessibleCustomers(
        client.config.refreshToken,
      );
      expect(Array.isArray(response.resource_names)).toBe(true);
      expect(response.resource_names.length).toBeGreaterThan(0);
    });
  },
);
