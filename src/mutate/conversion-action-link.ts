/**
 * CampaignConversionGoal builder — links a campaign to customer-level
 * conversion goals. Google Ads API v14+ removed the standalone
 * `ConversionActionLink` entity in favor of `CampaignConversionGoal`;
 * this builder emits that entity. The caller-facing name stays
 * "ConversionActionLink" because the public contract is about linking
 * campaigns to conversion tracking, not about the upstream entity name.
 *
 * Category and origin are fixed at DEFAULT / WEBSITE for the Search
 * publishing pipeline. Extend the spec type + this builder when the
 * pipeline adds app, call, or store conversion goals.
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type { ConversionActionLinkSpec } from "../types.js";

export function buildConversionActionLinkMutate(
  spec: ConversionActionLinkSpec,
): MutateOperation<resources.ICampaignConversionGoal> {
  const resource: resources.ICampaignConversionGoal = {
    resource_name: spec.resourceName ?? null,
    campaign: spec.campaignResourceName,
    category: enums.ConversionActionCategory.DEFAULT,
    origin: enums.ConversionOrigin.WEBSITE,
    biddable: spec.biddable ?? true,
  };
  return {
    entity: "campaign_conversion_goal",
    operation: "update",
    resource,
  };
}
