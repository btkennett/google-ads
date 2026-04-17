/**
 * AdGroupCriterion builders — keyword (positive) and negative keyword.
 *
 * The two builders are separate functions because the call sites are
 * semantically distinct: a caller adding a keyword and a caller adding a
 * negative keyword should not share a boolean toggle — separate names
 * catch typos at the call site.
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type { KeywordCriterionSpec, NegativeKeywordCriterionSpec } from "../types.js";

const MATCH_TYPE: Record<KeywordCriterionSpec["matchType"], number> = {
  EXACT: enums.KeywordMatchType.EXACT,
  PHRASE: enums.KeywordMatchType.PHRASE,
  BROAD: enums.KeywordMatchType.BROAD,
};

const CRITERION_STATUS: Record<
  NonNullable<KeywordCriterionSpec["status"]>,
  number
> = {
  ENABLED: enums.AdGroupCriterionStatus.ENABLED,
  PAUSED: enums.AdGroupCriterionStatus.PAUSED,
};

export function buildKeywordCriterionMutate(
  spec: KeywordCriterionSpec,
): MutateOperation<resources.IAdGroupCriterion> {
  const resource: resources.IAdGroupCriterion = {
    resource_name: spec.resourceName ?? null,
    ad_group: spec.adGroupResourceName,
    negative: false,
    keyword: {
      text: spec.text,
      match_type: MATCH_TYPE[spec.matchType],
    },
  };
  if (spec.status !== undefined) resource.status = CRITERION_STATUS[spec.status];
  if (spec.cpcBidMicros !== undefined) resource.cpc_bid_micros = spec.cpcBidMicros;
  return { entity: "ad_group_criterion", operation: "create", resource };
}

export function buildNegativeKeywordCriterionMutate(
  spec: NegativeKeywordCriterionSpec,
): MutateOperation<resources.IAdGroupCriterion> {
  const resource: resources.IAdGroupCriterion = {
    resource_name: spec.resourceName ?? null,
    ad_group: spec.adGroupResourceName,
    negative: true,
    keyword: {
      text: spec.text,
      match_type: MATCH_TYPE[spec.matchType],
    },
  };
  return { entity: "ad_group_criterion", operation: "create", resource };
}

export function buildAdGroupCriterionRemoveMutate(
  resourceName: string,
): MutateOperation<resources.IAdGroupCriterion> {
  return {
    entity: "ad_group_criterion",
    operation: "remove",
    resource: { resource_name: resourceName },
  };
}
