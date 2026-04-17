/**
 * @foundrynorth/google-ads — typed Google Ads API client for Foundry North
 * SEM publishing.
 *
 * Prefer subpath imports in production code for stable import graphs:
 *   import { createGoogleAdsClient } from "@foundrynorth/google-ads/auth";
 *   import { buildCampaignMutate } from "@foundrynorth/google-ads/mutate";
 *   import { executeMutateAtomic, dryRunMutate } from "@foundrynorth/google-ads/execute";
 *   import { query, queryAll } from "@foundrynorth/google-ads/query";
 *   import { assertSandboxSafety } from "@foundrynorth/google-ads/sandbox";
 *
 * This root barrel re-exports the most common surfaces for convenience.
 */

export {
  createGoogleAdsClient,
  readGoogleAdsEnv,
  resolveActiveCustomerId,
  normalizeCustomerId,
  clearGoogleAdsClientCache,
  type ReadGoogleAdsEnvOptions,
} from "./auth/index.js";

export { assertSandboxSafety, type SandboxSafetyInput } from "./sandbox/index.js";

export {
  executeMutateAtomic,
  dryRunMutate,
  type ExecuteMutateInternalDeps,
} from "./execute/index.js";

export { query, queryAll, type QueryOptions, type QueryDeps } from "./query/index.js";

export {
  GoogleAdsError,
  GoogleAdsConfigError,
  GoogleAdsAuthError,
  GoogleAdsRequestError,
  GoogleAdsTransientError,
  GoogleAdsSandboxViolation,
  GoogleAdsCircuitOpenError,
  type GoogleAdsErrorDetails,
} from "./errors.js";

export type {
  GoogleAdsConfig,
  GoogleAdsMode,
  GoogleAdsCustomerId,
  GoogleAdsErrorCategory,
  ExecuteOptions,
  ExecuteResult,
  BiddingStrategy,
  CampaignSpec,
  CampaignBudgetSpec,
  AdGroupSpec,
  KeywordCriterionSpec,
  NegativeKeywordCriterionSpec,
  KeywordMatchType,
  RsaAdSpec,
  RsaAssetSpec,
  GeoTargetSpec,
  LanguageTargetSpec,
  DeviceModifierSpec,
  DeviceType,
  ConversionActionSpec,
  ConversionActionLinkSpec,
  MutateOperation,
} from "./types.js";

export {
  buildCampaignBudgetMutate,
  buildCampaignBudgetUpdateMutate,
  buildCampaignBudgetRemoveMutate,
  buildCampaignMutate,
  buildCampaignUpdateMutate,
  buildCampaignRemoveMutate,
  buildAdGroupMutate,
  buildAdGroupUpdateMutate,
  buildAdGroupRemoveMutate,
  buildKeywordCriterionMutate,
  buildNegativeKeywordCriterionMutate,
  buildAdGroupCriterionRemoveMutate,
  buildRsaAdMutate,
  buildAdGroupAdRemoveMutate,
  buildGeoTargetMutate,
  buildLanguageTargetMutate,
  buildDeviceModifierMutate,
  buildCampaignCriterionRemoveMutate,
  buildConversionActionMutate,
  buildConversionActionRemoveMutate,
  buildConversionActionLinkMutate,
  buildMutateBatch,
} from "./mutate/index.js";

// NOTE: resilience/internal (getBreakerForCustomer, resetAllBreakers,
// breakerCount) is intentionally NOT re-exported from the root barrel.
// Those are test helpers / internal observability hooks that must not
// ship as public API. The package `exports` map has no `./resilience`
// entry, and consumers that need them (only our own tests should) must
// import directly from `./resilience/internal.js` via a deep relative
// path — which is only safe inside this repo, not from consumers.
