import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildConversionActionMutate,
  buildConversionActionRemoveMutate,
} from "../../src/mutate/conversion-action.js";
import { buildConversionActionLinkMutate } from "../../src/mutate/conversion-action-link.js";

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
      campaignResourceName: "customers/111/campaigns/22",
    });
    expect(op.entity).toBe("campaign_conversion_goal");
    expect(op.operation).toBe("update");
    expect(op.resource.campaign).toBe("customers/111/campaigns/22");
    expect(op.resource.biddable).toBe(true);
  });

  it("respects a biddable=false override", () => {
    const op = buildConversionActionLinkMutate({
      campaignResourceName: "customers/111/campaigns/22",
      biddable: false,
    });
    expect(op.resource.biddable).toBe(false);
  });
});
