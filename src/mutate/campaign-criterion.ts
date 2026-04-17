/**
 * CampaignCriterion builders — geo, language, device modifier.
 *
 * Campaign-level criteria target or exclude locations, restrict language,
 * or apply device bid adjustments. Each shares the same envelope but
 * differs in the tagged-union payload (`location`, `language`, `device`).
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type {
  DeviceModifierSpec,
  GeoTargetSpec,
  LanguageTargetSpec,
} from "../types.js";

const DEVICE: Record<DeviceModifierSpec["device"], number> = {
  MOBILE: enums.Device.MOBILE,
  TABLET: enums.Device.TABLET,
  DESKTOP: enums.Device.DESKTOP,
  CONNECTED_TV: enums.Device.CONNECTED_TV,
  OTHER: enums.Device.OTHER,
};

export function buildGeoTargetMutate(
  spec: GeoTargetSpec,
): MutateOperation<resources.ICampaignCriterion> {
  const resource: resources.ICampaignCriterion = {
    resource_name: spec.resourceName ?? null,
    campaign: spec.campaignResourceName,
    negative: spec.negative ?? false,
    location: {
      geo_target_constant: `geoTargetConstants/${spec.geoTargetConstantId}`,
    },
  };
  if (spec.bidModifier !== undefined) resource.bid_modifier = spec.bidModifier;
  return { entity: "campaign_criterion", operation: "create", resource };
}

export function buildLanguageTargetMutate(
  spec: LanguageTargetSpec,
): MutateOperation<resources.ICampaignCriterion> {
  const resource: resources.ICampaignCriterion = {
    resource_name: spec.resourceName ?? null,
    campaign: spec.campaignResourceName,
    negative: spec.negative ?? false,
    language: {
      language_constant: `languageConstants/${spec.languageConstantId}`,
    },
  };
  return { entity: "campaign_criterion", operation: "create", resource };
}

export function buildDeviceModifierMutate(
  spec: DeviceModifierSpec,
): MutateOperation<resources.ICampaignCriterion> {
  if (!(spec.bidModifier >= 0 && spec.bidModifier <= 10)) {
    throw new Error(
      `Device bid modifier must be between 0.0 and 10.0, got ${spec.bidModifier}`,
    );
  }
  const resource: resources.ICampaignCriterion = {
    resource_name: spec.resourceName ?? null,
    campaign: spec.campaignResourceName,
    device: { type: DEVICE[spec.device] },
    bid_modifier: spec.bidModifier,
  };
  return { entity: "campaign_criterion", operation: "create", resource };
}

export function buildCampaignCriterionRemoveMutate(
  resourceName: string,
): MutateOperation<resources.ICampaignCriterion> {
  return {
    entity: "campaign_criterion",
    operation: "remove",
    resource: { resource_name: resourceName },
  };
}
