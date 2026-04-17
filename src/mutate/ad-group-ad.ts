/**
 * AdGroupAd builder — currently supports Responsive Search Ads (RSA).
 *
 * RSA is the canonical Search ad type post-ETA sunset (2022). The spec
 * accepts up to 15 headlines and 4 descriptions; Google enforces min/max
 * limits server-side and returns `INVALID_ARGUMENT` with a path pointing
 * at the offending asset.
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type { RsaAdSpec, RsaAssetSpec } from "../types.js";

const AD_STATUS: Record<NonNullable<RsaAdSpec["status"]>, number> = {
  ENABLED: enums.AdGroupAdStatus.ENABLED,
  PAUSED: enums.AdGroupAdStatus.PAUSED,
};

const SERVED_ASSET_FIELD: Record<NonNullable<RsaAssetSpec["pinnedField"]>, number> = {
  HEADLINE_1: enums.ServedAssetFieldType.HEADLINE_1,
  HEADLINE_2: enums.ServedAssetFieldType.HEADLINE_2,
  HEADLINE_3: enums.ServedAssetFieldType.HEADLINE_3,
  DESCRIPTION_1: enums.ServedAssetFieldType.DESCRIPTION_1,
  DESCRIPTION_2: enums.ServedAssetFieldType.DESCRIPTION_2,
};

function toAdAsset(asset: RsaAssetSpec): { text: string; pinned_field?: number } {
  const out: { text: string; pinned_field?: number } = { text: asset.text };
  if (asset.pinnedField !== undefined) {
    out.pinned_field = SERVED_ASSET_FIELD[asset.pinnedField];
  }
  return out;
}

export function buildRsaAdMutate(
  spec: RsaAdSpec,
): MutateOperation<resources.IAdGroupAd> {
  if (spec.headlines.length < 3) {
    throw new Error(
      `RSA requires at least 3 headlines, got ${spec.headlines.length}`,
    );
  }
  if (spec.descriptions.length < 2) {
    throw new Error(
      `RSA requires at least 2 descriptions, got ${spec.descriptions.length}`,
    );
  }
  if (spec.finalUrls.length === 0) {
    throw new Error("RSA requires at least 1 final URL");
  }

  const ad: resources.IAd = {
    final_urls: [...spec.finalUrls],
    responsive_search_ad: {
      headlines: spec.headlines.map(toAdAsset),
      descriptions: spec.descriptions.map(toAdAsset),
      path1: spec.path1,
      path2: spec.path2,
    },
  };
  if (spec.trackingUrlTemplate !== undefined) {
    ad.tracking_url_template = spec.trackingUrlTemplate;
  }

  const resource: resources.IAdGroupAd = {
    resource_name: spec.resourceName ?? null,
    ad_group: spec.adGroupResourceName,
    status: spec.status !== undefined ? AD_STATUS[spec.status] : AD_STATUS.PAUSED,
    ad,
  };

  return { entity: "ad_group_ad", operation: "create", resource };
}

export function buildAdGroupAdRemoveMutate(
  resourceName: string,
): MutateOperation<resources.IAdGroupAd> {
  return {
    entity: "ad_group_ad",
    operation: "remove",
    resource: { resource_name: resourceName },
  };
}
