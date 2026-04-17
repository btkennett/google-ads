import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildCampaignMutate,
  buildCampaignRemoveMutate,
  buildCampaignUpdateMutate,
} from "../../src/mutate/campaign.js";

describe("buildCampaignMutate", () => {
  it("emits a create op with manual_cpc bidding strategy", () => {
    const op = buildCampaignMutate({
      name: "Search — Brand",
      advertisingChannelType: "SEARCH",
      status: "PAUSED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: { kind: "manual_cpc", enhancedCpcEnabled: true },
      networkSettings: {
        targetGoogleSearch: true,
        targetSearchNetwork: false,
      },
    });
    expect(op.entity).toBe("campaign");
    expect(op.operation).toBe("create");
    expect(op.resource.advertising_channel_type).toBe(
      enums.AdvertisingChannelType.SEARCH,
    );
    expect(op.resource.status).toBe(enums.CampaignStatus.PAUSED);
    expect(op.resource.manual_cpc?.enhanced_cpc_enabled).toBe(true);
    expect(op.resource.campaign_budget).toBe("customers/111/campaignBudgets/-1");
    expect(op.resource.network_settings?.target_google_search).toBe(true);
  });

  it("maps start/end dates to v23 start_date_time/end_date_time", () => {
    const op = buildCampaignMutate({
      name: "Flight",
      advertisingChannelType: "SEARCH",
      status: "ENABLED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: { kind: "maximize_clicks" },
      startDate: "2026-05-01",
      endDate: "2026-06-01",
    });
    expect(op.resource.start_date_time).toBe("2026-05-01");
    expect(op.resource.end_date_time).toBe("2026-06-01");
  });

  it("expands target_cpa bidding to the correct nested field", () => {
    const op = buildCampaignMutate({
      name: "Perf",
      advertisingChannelType: "SEARCH",
      status: "ENABLED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: { kind: "target_cpa", targetCpaMicros: 12_000_000 },
    });
    expect(op.resource.target_cpa?.target_cpa_micros).toBe(12_000_000);
  });

  it("expands target_roas bidding", () => {
    const op = buildCampaignMutate({
      name: "Roas",
      advertisingChannelType: "SHOPPING",
      status: "ENABLED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: { kind: "target_roas", targetRoas: 3.5 },
    });
    expect(op.resource.target_roas?.target_roas).toBe(3.5);
  });

  it("expands maximize_conversions with optional target_cpa_micros", () => {
    const op = buildCampaignMutate({
      name: "MaxC",
      advertisingChannelType: "SEARCH",
      status: "ENABLED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: {
        kind: "maximize_conversions",
        targetCpaMicros: 8_000_000,
      },
    });
    expect(op.resource.maximize_conversions?.target_cpa_micros).toBe(8_000_000);
  });

  it("expands maximize_conversion_value with target_roas", () => {
    const op = buildCampaignMutate({
      name: "MaxCV",
      advertisingChannelType: "SEARCH",
      status: "ENABLED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: {
        kind: "maximize_conversion_value",
        targetRoas: 2.1,
      },
    });
    expect(op.resource.maximize_conversion_value?.target_roas).toBe(2.1);
  });

  it("encodes maximize_clicks as target_spend per v23 ICampaign proto", () => {
    // Google Ads API v23 has no `maximize_clicks` field on ICampaign — the
    // bidding `oneof` uses `target_spend` to implement the Maximize Clicks
    // strategy. Verified against google-ads-node@23.0.0
    // Campaign.campaign_bidding_strategy oneof members.
    const withCeiling = buildCampaignMutate({
      name: "MaxClicks",
      advertisingChannelType: "SEARCH",
      status: "ENABLED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: {
        kind: "maximize_clicks",
        cpcBidCeilingMicros: 2_500_000,
      },
    });
    expect(withCeiling.resource.target_spend?.cpc_bid_ceiling_micros).toBe(
      2_500_000,
    );
    // No maximize_conversions side-effect: the builder MUST NOT touch
    // unrelated bidding fields. Callers own mutual-exclusivity.
    expect(
      Object.prototype.hasOwnProperty.call(
        withCeiling.resource,
        "maximize_conversions",
      ),
    ).toBe(false);

    const withoutCeiling = buildCampaignMutate({
      name: "MaxClicksNoCap",
      advertisingChannelType: "SEARCH",
      status: "ENABLED",
      campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
      biddingStrategy: { kind: "maximize_clicks" },
    });
    expect(withoutCeiling.resource.target_spend).toBeDefined();
    expect(
      withoutCeiling.resource.target_spend?.cpc_bid_ceiling_micros,
    ).toBeUndefined();
  });

  it("expands manual_cpm and target_spend", () => {
    expect(
      buildCampaignMutate({
        name: "Cpm",
        advertisingChannelType: "VIDEO",
        status: "PAUSED",
        campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
        biddingStrategy: { kind: "manual_cpm" },
      }).resource.manual_cpm,
    ).toEqual({});

    expect(
      buildCampaignMutate({
        name: "Ts",
        advertisingChannelType: "SEARCH",
        status: "PAUSED",
        campaignBudgetResourceName: "customers/111/campaignBudgets/-1",
        biddingStrategy: {
          kind: "target_spend",
          cpcBidCeilingMicros: 1_000_000,
        },
      }).resource.target_spend?.cpc_bid_ceiling_micros,
    ).toBe(1_000_000);
  });
});

describe("buildCampaignUpdateMutate", () => {
  it("only emits fields present in the partial", () => {
    const op = buildCampaignUpdateMutate("customers/111/campaigns/55", {
      status: "ENABLED",
    });
    expect(op.operation).toBe("update");
    expect(op.resource.status).toBe(enums.CampaignStatus.ENABLED);
    expect(op.resource.name).toBeUndefined();
  });
});

describe("buildCampaignRemoveMutate", () => {
  it("emits a remove op", () => {
    const op = buildCampaignRemoveMutate("customers/111/campaigns/55");
    expect(op.operation).toBe("remove");
    expect(op.resource.resource_name).toBe("customers/111/campaigns/55");
  });
});
