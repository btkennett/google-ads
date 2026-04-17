/**
 * Campaign mutate builder. Supports create, update, remove.
 *
 * Bidding strategy is encoded as a tagged union in the spec and expanded
 * to the correct library field here (e.g. `manual_cpc`, `target_cpa`).
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type { BiddingStrategy, CampaignSpec } from "../types.js";

const CHANNEL_TYPE: Record<CampaignSpec["advertisingChannelType"], number> = {
  SEARCH: enums.AdvertisingChannelType.SEARCH,
  DISPLAY: enums.AdvertisingChannelType.DISPLAY,
  SHOPPING: enums.AdvertisingChannelType.SHOPPING,
  VIDEO: enums.AdvertisingChannelType.VIDEO,
  MULTI_CHANNEL: enums.AdvertisingChannelType.MULTI_CHANNEL,
  LOCAL: enums.AdvertisingChannelType.LOCAL,
  SMART: enums.AdvertisingChannelType.SMART,
  PERFORMANCE_MAX: enums.AdvertisingChannelType.PERFORMANCE_MAX,
  LOCAL_SERVICES: enums.AdvertisingChannelType.LOCAL_SERVICES,
  DEMAND_GEN: enums.AdvertisingChannelType.DEMAND_GEN,
  TRAVEL: enums.AdvertisingChannelType.TRAVEL,
};

const CAMPAIGN_STATUS: Record<CampaignSpec["status"], number> = {
  ENABLED: enums.CampaignStatus.ENABLED,
  PAUSED: enums.CampaignStatus.PAUSED,
};

function applyBidding(
  resource: resources.ICampaign,
  bidding: BiddingStrategy,
): void {
  switch (bidding.kind) {
    case "manual_cpc":
      resource.manual_cpc = {
        enhanced_cpc_enabled: bidding.enhancedCpcEnabled ?? false,
      };
      return;
    case "manual_cpm":
      resource.manual_cpm = {};
      return;
    case "maximize_clicks":
      // Google Ads API v23: "Maximize Clicks" is encoded on ICampaign via
      // `target_spend` with optional `cpc_bid_ceiling_micros`. There is no
      // `maximize_clicks` field on the Campaign resource; the bidding
      // `oneof` uses `target_spend` for this strategy. Verified against
      // google-ads-node@23.0.0 protos (Campaign.campaign_bidding_strategy
      // oneof members).
      resource.target_spend = {
        cpc_bid_ceiling_micros: bidding.cpcBidCeilingMicros,
      };
      return;
    case "maximize_conversions":
      resource.maximize_conversions = {
        target_cpa_micros: bidding.targetCpaMicros,
      };
      return;
    case "maximize_conversion_value":
      resource.maximize_conversion_value = {
        target_roas: bidding.targetRoas,
      };
      return;
    case "target_cpa":
      resource.target_cpa = { target_cpa_micros: bidding.targetCpaMicros };
      return;
    case "target_roas":
      resource.target_roas = { target_roas: bidding.targetRoas };
      return;
    case "target_spend":
      resource.target_spend = {
        cpc_bid_ceiling_micros: bidding.cpcBidCeilingMicros,
      };
      return;
  }
}

export function buildCampaignMutate(
  spec: CampaignSpec,
): MutateOperation<resources.ICampaign> {
  const resource: resources.ICampaign = {
    resource_name: spec.resourceName ?? null,
    name: spec.name,
    status: CAMPAIGN_STATUS[spec.status],
    advertising_channel_type: CHANNEL_TYPE[spec.advertisingChannelType],
    campaign_budget: spec.campaignBudgetResourceName,
  };

  if (spec.startDate) resource.start_date_time = spec.startDate;
  if (spec.endDate) resource.end_date_time = spec.endDate;

  if (spec.networkSettings) {
    resource.network_settings = {
      target_google_search: spec.networkSettings.targetGoogleSearch ?? true,
      target_search_network: spec.networkSettings.targetSearchNetwork ?? false,
      target_content_network: spec.networkSettings.targetContentNetwork ?? false,
      target_partner_search_network:
        spec.networkSettings.targetPartnerSearchNetwork ?? false,
    };
  }

  applyBidding(resource, spec.biddingStrategy);

  return { entity: "campaign", operation: "create", resource };
}

export function buildCampaignUpdateMutate(
  resourceName: string,
  partial: Partial<Omit<CampaignSpec, "resourceName">>,
): MutateOperation<resources.ICampaign> {
  const resource: resources.ICampaign = { resource_name: resourceName };
  if (partial.name !== undefined) resource.name = partial.name;
  if (partial.status !== undefined) resource.status = CAMPAIGN_STATUS[partial.status];
  if (partial.advertisingChannelType !== undefined) {
    resource.advertising_channel_type = CHANNEL_TYPE[partial.advertisingChannelType];
  }
  if (partial.campaignBudgetResourceName !== undefined) {
    resource.campaign_budget = partial.campaignBudgetResourceName;
  }
  if (partial.startDate !== undefined) resource.start_date_time = partial.startDate;
  if (partial.endDate !== undefined) resource.end_date_time = partial.endDate;
  if (partial.biddingStrategy) applyBidding(resource, partial.biddingStrategy);
  return { entity: "campaign", operation: "update", resource };
}

export function buildCampaignRemoveMutate(
  resourceName: string,
): MutateOperation<resources.ICampaign> {
  return {
    entity: "campaign",
    operation: "remove",
    resource: { resource_name: resourceName },
  };
}
