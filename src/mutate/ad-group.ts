/**
 * AdGroup mutate builder.
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type { AdGroupSpec } from "../types.js";

const AD_GROUP_STATUS: Record<AdGroupSpec["status"], number> = {
  ENABLED: enums.AdGroupStatus.ENABLED,
  PAUSED: enums.AdGroupStatus.PAUSED,
};

const AD_GROUP_TYPE: Record<NonNullable<AdGroupSpec["type"]>, number> = {
  SEARCH_STANDARD: enums.AdGroupType.SEARCH_STANDARD,
  DISPLAY_STANDARD: enums.AdGroupType.DISPLAY_STANDARD,
  SHOPPING_PRODUCT_ADS: enums.AdGroupType.SHOPPING_PRODUCT_ADS,
  VIDEO_BUMPER: enums.AdGroupType.VIDEO_BUMPER,
  VIDEO_TRUE_VIEW_IN_STREAM: enums.AdGroupType.VIDEO_TRUE_VIEW_IN_STREAM,
  VIDEO_TRUE_VIEW_IN_DISPLAY: enums.AdGroupType.VIDEO_TRUE_VIEW_IN_DISPLAY,
  SEARCH_DYNAMIC_ADS: enums.AdGroupType.SEARCH_DYNAMIC_ADS,
};

export function buildAdGroupMutate(spec: AdGroupSpec): MutateOperation<resources.IAdGroup> {
  const resource: resources.IAdGroup = {
    resource_name: spec.resourceName ?? null,
    name: spec.name,
    campaign: spec.campaignResourceName,
    status: AD_GROUP_STATUS[spec.status],
    type: spec.type !== undefined ? AD_GROUP_TYPE[spec.type] : enums.AdGroupType.SEARCH_STANDARD,
  };
  if (spec.cpcBidMicros !== undefined) resource.cpc_bid_micros = spec.cpcBidMicros;
  return { entity: "ad_group", operation: "create", resource };
}

export function buildAdGroupUpdateMutate(
  resourceName: string,
  partial: Partial<Omit<AdGroupSpec, "resourceName" | "campaignResourceName">>,
): MutateOperation<resources.IAdGroup> {
  const resource: resources.IAdGroup = { resource_name: resourceName };
  if (partial.name !== undefined) resource.name = partial.name;
  if (partial.status !== undefined) resource.status = AD_GROUP_STATUS[partial.status];
  if (partial.cpcBidMicros !== undefined) resource.cpc_bid_micros = partial.cpcBidMicros;
  if (partial.type !== undefined) resource.type = AD_GROUP_TYPE[partial.type];
  return { entity: "ad_group", operation: "update", resource };
}

export function buildAdGroupRemoveMutate(
  resourceName: string,
): MutateOperation<resources.IAdGroup> {
  return {
    entity: "ad_group",
    operation: "remove",
    resource: { resource_name: resourceName },
  };
}
