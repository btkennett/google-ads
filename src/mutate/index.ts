/**
 * @foundrynorth/google-ads/mutate — typed builders for every Google Ads
 * resource we publish in the SEM pipeline. Each builder returns a
 * `MutateOperation` from `google-ads-api` ready to hand to
 * `executeMutateAtomic` or `dryRunMutate`.
 */

export {
  buildCampaignBudgetMutate,
  buildCampaignBudgetUpdateMutate,
  buildCampaignBudgetRemoveMutate,
} from "./campaign-budget.js";

export {
  buildCampaignMutate,
  buildCampaignUpdateMutate,
  buildCampaignRemoveMutate,
} from "./campaign.js";

export {
  buildAdGroupMutate,
  buildAdGroupUpdateMutate,
  buildAdGroupRemoveMutate,
} from "./ad-group.js";

export {
  buildKeywordCriterionMutate,
  buildNegativeKeywordCriterionMutate,
  buildAdGroupCriterionRemoveMutate,
} from "./ad-group-criterion.js";

export {
  buildRsaAdMutate,
  buildAdGroupAdRemoveMutate,
} from "./ad-group-ad.js";

export {
  buildGeoTargetMutate,
  buildLanguageTargetMutate,
  buildDeviceModifierMutate,
  buildCampaignCriterionRemoveMutate,
} from "./campaign-criterion.js";

export {
  buildConversionActionMutate,
  buildConversionActionRemoveMutate,
} from "./conversion-action.js";

export { buildConversionActionLinkMutate } from "./conversion-action-link.js";

export { buildMutateBatch } from "./batch.js";
export { ENTITY_PRIORITY, priorityFor } from "./ordering.js";

export type {
  CampaignSpec,
  CampaignBudgetSpec,
  AdGroupSpec,
  KeywordCriterionSpec,
  NegativeKeywordCriterionSpec,
  RsaAdSpec,
  RsaAssetSpec,
  GeoTargetSpec,
  LanguageTargetSpec,
  DeviceModifierSpec,
  DeviceType,
  ConversionActionSpec,
  ConversionActionLinkSpec,
  BiddingStrategy,
  MutateOperation,
} from "../types.js";
