/**
 * Sandbox safety guard — asserts that the customer ID being mutated is
 * allowed under the current `GoogleAdsMode`. Called unconditionally at the
 * top of `executeMutateAtomic` and `dryRunMutate`.
 *
 * Fails closed: no `NODE_ENV` bypass, no "skip if no creds" branch.
 * Non-prod mode is still production for security purposes.
 */

import { GoogleAdsSandboxViolation } from "../errors.js";
import { normalizeCustomerId } from "../auth/index.js";
import type { GoogleAdsCustomerId, GoogleAdsMode } from "../types.js";

export interface SandboxSafetyInput {
  readonly customerId: string;
  readonly mode: GoogleAdsMode;
  readonly activeCustomerId: GoogleAdsCustomerId;
  readonly allowlist?: readonly GoogleAdsCustomerId[];
}

/**
 * Throws `GoogleAdsSandboxViolation` if the given customer ID is not
 * permitted under the active mode. In `prod` mode, any 10-digit ID is
 * accepted (the caller's authorization model owns which customers the
 * signed-in user can touch). In `sandbox` mode, the ID must match
 * `activeCustomerId` or appear in `allowlist`.
 */
export function assertSandboxSafety(input: SandboxSafetyInput): GoogleAdsCustomerId {
  const normalized = normalizeCustomerId(input.customerId);
  if (input.mode === "prod") return normalized;

  if (normalized === input.activeCustomerId) return normalized;
  const allowlist = input.allowlist ?? [];
  if (allowlist.includes(normalized)) return normalized;

  throw new GoogleAdsSandboxViolation(
    `Customer ID ${normalized} is not allowed in sandbox mode. ` +
      `Active sandbox customer is ${input.activeCustomerId}; allowlist has ${allowlist.length} entries.`,
    {
      code: "SANDBOX_CUSTOMER_NOT_ALLOWED",
      fieldPath: "customerId",
    },
  );
}
