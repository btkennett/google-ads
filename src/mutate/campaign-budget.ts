/**
 * CampaignBudget mutate builder — translates a narrow spec into the exact
 * shape the `google-ads-api` library expects for atomic mutation.
 *
 * Update operations automatically generate a field mask from the keys
 * present in `partialResource`. Remove operations only need the resource
 * name.
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type { CampaignBudgetSpec } from "../types.js";

const DELIVERY_METHOD: Record<NonNullable<CampaignBudgetSpec["deliveryMethod"]>, number> = {
  STANDARD: enums.BudgetDeliveryMethod.STANDARD,
  ACCELERATED: enums.BudgetDeliveryMethod.ACCELERATED,
};

export function buildCampaignBudgetMutate(
  spec: CampaignBudgetSpec,
): MutateOperation<resources.ICampaignBudget> {
  const resource: resources.ICampaignBudget = {
    resource_name: spec.resourceName ?? null,
    name: spec.name,
    amount_micros: spec.amountMicros,
    delivery_method:
      spec.deliveryMethod !== undefined ? DELIVERY_METHOD[spec.deliveryMethod] : undefined,
    explicitly_shared: spec.explicitlyShared ?? false,
  };

  return {
    entity: "campaign_budget",
    operation: "create",
    resource,
  };
}

export function buildCampaignBudgetUpdateMutate(
  resourceName: string,
  partial: Partial<Omit<CampaignBudgetSpec, "resourceName">>,
): MutateOperation<resources.ICampaignBudget> {
  const resource: resources.ICampaignBudget = {
    resource_name: resourceName,
  };
  if (partial.name !== undefined) resource.name = partial.name;
  if (partial.amountMicros !== undefined) resource.amount_micros = partial.amountMicros;
  if (partial.deliveryMethod !== undefined) {
    resource.delivery_method = DELIVERY_METHOD[partial.deliveryMethod];
  }
  if (partial.explicitlyShared !== undefined) {
    resource.explicitly_shared = partial.explicitlyShared;
  }

  return {
    entity: "campaign_budget",
    operation: "update",
    resource,
  };
}

export function buildCampaignBudgetRemoveMutate(
  resourceName: string,
): MutateOperation<resources.ICampaignBudget> {
  return {
    entity: "campaign_budget",
    operation: "remove",
    resource: { resource_name: resourceName },
  };
}
