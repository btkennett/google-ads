import { describe, expect, it } from "vitest";
import { assertSandboxSafety } from "../src/sandbox/index.js";
import { GoogleAdsSandboxViolation } from "../src/errors.js";
import type { GoogleAdsCustomerId } from "../src/types.js";

const ACTIVE = "1234567890" as GoogleAdsCustomerId;
const ALLOWED = "2222222222" as GoogleAdsCustomerId;
const FOREIGN = "9876543210";

describe("assertSandboxSafety", () => {
  it("allows the active customer id in sandbox mode", () => {
    expect(
      assertSandboxSafety({
        customerId: "1234567890",
        mode: "sandbox",
        activeCustomerId: ACTIVE,
      }),
    ).toBe("1234567890");
  });

  it("allows any id in prod mode (caller owns authz)", () => {
    expect(
      assertSandboxSafety({
        customerId: FOREIGN,
        mode: "prod",
        activeCustomerId: ACTIVE,
      }),
    ).toBe(FOREIGN);
  });

  it("allows allowlisted ids in sandbox mode", () => {
    expect(
      assertSandboxSafety({
        customerId: "2222222222",
        mode: "sandbox",
        activeCustomerId: ACTIVE,
        allowlist: [ALLOWED],
      }),
    ).toBe("2222222222");
  });

  it("throws for non-allowlisted ids in sandbox mode", () => {
    expect(() =>
      assertSandboxSafety({
        customerId: FOREIGN,
        mode: "sandbox",
        activeCustomerId: ACTIVE,
      }),
    ).toThrow(GoogleAdsSandboxViolation);
  });

  it("normalizes dashes in the input before checking", () => {
    expect(
      assertSandboxSafety({
        customerId: "123-456-7890",
        mode: "sandbox",
        activeCustomerId: ACTIVE,
      }),
    ).toBe("1234567890");
  });

  it("error message references allowlist size for operator diagnostics", () => {
    try {
      assertSandboxSafety({
        customerId: FOREIGN,
        mode: "sandbox",
        activeCustomerId: ACTIVE,
        allowlist: [ALLOWED],
      });
      expect.fail("expected throw");
    } catch (err) {
      expect((err as Error).message).toMatch(/allowlist has 1/);
    }
  });
});
