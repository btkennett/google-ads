import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildConversionActionMutate,
  buildConversionActionRemoveMutate,
} from "../../src/mutate/conversion-action.js";
import { buildConversionActionLinkMutate } from "../../src/mutate/conversion-action-link.js";
import { GoogleAdsRequestError } from "../../src/errors.js";

const LINK_RESOURCE_NAME =
  "customers/111/campaignConversionGoals/22~SUBMIT_LEAD_FORM~WEBSITE";

describe("buildConversionActionMutate", () => {
  it("emits a create op with category + type + value settings", () => {
    const op = buildConversionActionMutate({
      name: "Purchase",
      category: "PURCHASE",
      type: "WEBPAGE",
      status: "ENABLED",
      valueSettings: {
        defaultValue: 50,
        defaultCurrencyCode: "USD",
        alwaysUseDefaultValue: true,
      },
      clickThroughLookbackWindowDays: 30,
      viewThroughLookbackWindowDays: 1,
      countingType: "ONE_PER_CLICK",
      includeInConversionsMetric: true,
      primaryForGoal: true,
    });
    expect(op.entity).toBe("conversion_action");
    expect(op.resource.name).toBe("Purchase");
    expect(op.resource.category).toBe(
      enums.ConversionActionCategory.PURCHASE,
    );
    expect(op.resource.type).toBe(enums.ConversionActionType.WEBPAGE);
    expect(op.resource.status).toBe(enums.ConversionActionStatus.ENABLED);
    expect(op.resource.click_through_lookback_window_days).toBe(30);
    expect(op.resource.view_through_lookback_window_days).toBe(1);
    expect(op.resource.counting_type).toBe(
      enums.ConversionActionCountingType.ONE_PER_CLICK,
    );
    expect(op.resource.include_in_conversions_metric).toBe(true);
    expect(op.resource.primary_for_goal).toBe(true);
    expect(op.resource.value_settings?.default_value).toBe(50);
    expect(op.resource.value_settings?.always_use_default_value).toBe(true);
  });
});

describe("buildConversionActionRemoveMutate", () => {
  it("emits a remove op", () => {
    const op = buildConversionActionRemoveMutate(
      "customers/111/conversionActions/99",
    );
    expect(op.operation).toBe("remove");
  });
});

describe("buildConversionActionLinkMutate", () => {
  it("emits an update op for campaign_conversion_goal", () => {
    const op = buildConversionActionLinkMutate({
      resourceName: LINK_RESOURCE_NAME,
      campaignResourceName: "customers/111/campaigns/22",
    });
    expect(op.entity).toBe("campaign_conversion_goal");
    expect(op.operation).toBe("update");
    expect(op.resource.resource_name).toBe(LINK_RESOURCE_NAME);
    expect(op.resource.campaign).toBe("customers/111/campaigns/22");
    expect(op.resource.category).toBe(
      enums.ConversionActionCategory.SUBMIT_LEAD_FORM,
    );
    expect(op.resource.origin).toBe(enums.ConversionOrigin.WEBSITE);
    expect(op.resource.biddable).toBe(true);
  });

  it("respects a biddable=false override", () => {
    const op = buildConversionActionLinkMutate({
      resourceName: LINK_RESOURCE_NAME,
      campaignResourceName: "customers/111/campaigns/22",
      biddable: false,
    });
    expect(op.resource.biddable).toBe(false);
  });

  it("respects explicit category/origin overrides", () => {
    const op = buildConversionActionLinkMutate({
      resourceName: "customers/111/campaignConversionGoals/22~DEFAULT~WEBSITE",
      campaignResourceName: "customers/111/campaigns/22",
      category: "DEFAULT",
      origin: "WEBSITE",
    });
    expect(op.resource.category).toBe(enums.ConversionActionCategory.DEFAULT);
    expect(op.resource.origin).toBe(enums.ConversionOrigin.WEBSITE);
  });

  it("defaults category/origin from the resource name family", () => {
    const op = buildConversionActionLinkMutate({
      resourceName: "customers/111/campaignConversionGoals/22~DEFAULT~WEBSITE",
      campaignResourceName: "customers/111/campaigns/22",
    });
    expect(op.resource.category).toBe(enums.ConversionActionCategory.DEFAULT);
    expect(op.resource.origin).toBe(enums.ConversionOrigin.WEBSITE);
  });

  it("throws when category override does not match resource name family", () => {
    expect(() =>
      buildConversionActionLinkMutate({
        resourceName: "customers/111/campaignConversionGoals/22~DEFAULT~WEBSITE",
        campaignResourceName: "customers/111/campaigns/22",
        category: "SUBMIT_LEAD_FORM",
      }),
    ).toThrow(/does not match resource_name family/);
  });

  it("throws when resource name family is unsupported", () => {
    expect(() =>
      buildConversionActionLinkMutate({
        resourceName: "customers/111/campaignConversionGoals/22~PURCHASE~WEBSITE",
        campaignResourceName: "customers/111/campaigns/22",
      } as never),
    ).toThrow(/not supported by this builder/);
  });

  it("throws MISSING_RESOURCE_NAME when resourceName is absent", () => {
    // CampaignConversionGoal is system-managed — update requires a
    // looked-up resource name. Null would be rejected by the API with
    // INVALID_ARGUMENT; we fail fast at build time.
    expect(() =>
      buildConversionActionLinkMutate({
        campaignResourceName: "customers/111/campaigns/22",
      }),
    ).toThrow(GoogleAdsRequestError);

    try {
      buildConversionActionLinkMutate({
        campaignResourceName: "customers/111/campaigns/22",
      });
      expect.fail("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(GoogleAdsRequestError);
      expect((err as GoogleAdsRequestError).details.code).toBe(
        "MISSING_RESOURCE_NAME",
      );
    }
  });
});
