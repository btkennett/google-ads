/**
 * CampaignConversionGoal builder — links a campaign to customer-level
 * conversion goals. Google Ads API v14+ removed the standalone
 * `ConversionActionLink` entity in favor of `CampaignConversionGoal`;
 * this builder emits that entity. The caller-facing name stays
 * "ConversionActionLink" because the public contract is about linking
 * campaigns to conversion tracking, not about the upstream entity name.
 *
 * Category and origin must match the conversion action family the caller
 * wants to mark biddable for the campaign. Search publishing currently
 * uses SUBMIT_LEAD_FORM / WEBSITE for lead-form conversions.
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

const SUPPORTED_CATEGORIES = ["DEFAULT", "SUBMIT_LEAD_FORM"] as const;
const SUPPORTED_ORIGINS = ["WEBSITE"] as const;

type SupportedCategory = (typeof SUPPORTED_CATEGORIES)[number];
type SupportedOrigin = (typeof SUPPORTED_ORIGINS)[number];

function parseGoalFamily(
  resourceName: string,
): { category: SupportedCategory; origin: SupportedOrigin } {
  const match = resourceName.match(
    /^customers\/[^/]+\/campaignConversionGoals\/\d+~([A-Z_]+)~([A-Z_]+)$/,
  );
  if (!match?.[1] || !match?.[2]) {
    throw new GoogleAdsRequestError(
      `CampaignConversionGoal resource_name is not parseable: ${resourceName}`,
      { code: "BAD_RESOURCE_NAME", fieldPath: "resource_name" },
    );
  }

  const category = match[1];
  const origin = match[2];
  if (!SUPPORTED_CATEGORIES.includes(category as SupportedCategory)) {
    throw new GoogleAdsRequestError(
      `CampaignConversionGoal category is not supported by this builder: ${category}`,
      { code: "UNSUPPORTED_CATEGORY", fieldPath: "category" },
    );
  }
  if (!SUPPORTED_ORIGINS.includes(origin as SupportedOrigin)) {
    throw new GoogleAdsRequestError(
      `CampaignConversionGoal origin is not supported by this builder: ${origin}`,
      { code: "UNSUPPORTED_ORIGIN", fieldPath: "origin" },
    );
  }

  return {
    category: category as SupportedCategory,
    origin: origin as SupportedOrigin,
  };
}

export function buildConversionActionLinkMutate(
  spec: ConversionActionLinkSpec,
): MutateOperation<resources.ICampaignConversionGoal> {
  if (!spec.resourceName) {
    throw new GoogleAdsRequestError(
      "CampaignConversionGoal update requires spec.resourceName — this entity is system-managed and cannot be created by this builder; look up the existing resource name via GAQL first",
      { code: "MISSING_RESOURCE_NAME" },
    );
  }

  const family = parseGoalFamily(spec.resourceName);
  const category = spec.category ?? family.category;
  const origin = spec.origin ?? family.origin;

  if (category !== family.category) {
    throw new GoogleAdsRequestError(
      `CampaignConversionGoal category ${category} does not match resource_name family ${family.category}`,
      { code: "CATEGORY_RESOURCE_NAME_MISMATCH", fieldPath: "category" },
    );
  }

  if (origin !== family.origin) {
    throw new GoogleAdsRequestError(
      `CampaignConversionGoal origin ${origin} does not match resource_name family ${family.origin}`,
      { code: "ORIGIN_RESOURCE_NAME_MISMATCH", fieldPath: "origin" },
    );
  }

  const resource: resources.ICampaignConversionGoal = {
    resource_name: spec.resourceName,
    campaign: spec.campaignResourceName,
    category: enums.ConversionActionCategory[category],
    origin: enums.ConversionOrigin[origin],
    biddable: spec.biddable ?? true,
  };
  return {
    entity: "campaign_conversion_goal",
    operation: "update",
    resource,
  };
}
