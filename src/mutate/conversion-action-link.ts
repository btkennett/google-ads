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
 *
 * ONLY `update` is emitted: CampaignConversionGoal is a SYSTEM-managed
 * entity — the Google Ads API creates one implicitly for every
 * (campaign, category, origin) triple. Callers mutate biddability via
 * update; there is no create/remove API surface here. Therefore a
 * resolved `resource_name` is MANDATORY — null would be rejected by the
 * API with INVALID_ARGUMENT. We fail fast at build time.
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import { GoogleAdsRequestError } from "../errors.js";
import type { ConversionActionLinkSpec } from "../types.js";

export function buildConversionActionLinkMutate(
  spec: ConversionActionLinkSpec,
): MutateOperation<resources.ICampaignConversionGoal> {
  if (!spec.resourceName) {
    throw new GoogleAdsRequestError(
      "CampaignConversionGoal update requires spec.resourceName — this entity is system-managed and cannot be created by this builder; look up the existing resource name via GAQL first",
      { code: "MISSING_RESOURCE_NAME" },
    );
  }

  const resource: resources.ICampaignConversionGoal = {
    resource_name: spec.resourceName,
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
