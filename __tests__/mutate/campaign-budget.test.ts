import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildCampaignBudgetMutate,
  buildCampaignBudgetRemoveMutate,
  buildCampaignBudgetUpdateMutate,
} from "../../src/mutate/campaign-budget.js";

describe("buildCampaignBudgetMutate", () => {
  it("produces a create op with library-native enum values", () => {
    const op = buildCampaignBudgetMutate({
      name: "Test Budget",
      amountMicros: 5_000_000,
      deliveryMethod: "STANDARD",
      explicitlyShared: false,
    });
    expect(op.entity).toBe("campaign_budget");
    expect(op.operation).toBe("create");
    expect(op.resource.name).toBe("Test Budget");
    expect(op.resource.amount_micros).toBe(5_000_000);
    expect(op.resource.delivery_method).toBe(enums.BudgetDeliveryMethod.STANDARD);
  });

  it("carries a temporary resource name when provided", () => {
    const op = buildCampaignBudgetMutate({
      resourceName: "customers/111/campaignBudgets/-1",
      name: "Temp",
      amountMicros: 1_000_000,
    });
    expect(op.resource.resource_name).toBe("customers/111/campaignBudgets/-1");
  });

  it("defaults explicitly_shared to false", () => {
    const op = buildCampaignBudgetMutate({ name: "X", amountMicros: 1 });
    expect(op.resource.explicitly_shared).toBe(false);
  });
});

describe("buildCampaignBudgetUpdateMutate", () => {
  it("only includes keys present in the partial", () => {
    const op = buildCampaignBudgetUpdateMutate(
      "customers/111/campaignBudgets/22",
      { amountMicros: 9_000_000 },
    );
    expect(op.operation).toBe("update");
    expect(op.resource.resource_name).toBe("customers/111/campaignBudgets/22");
    expect(op.resource.amount_micros).toBe(9_000_000);
    expect(op.resource.name).toBeUndefined();
    expect(op.resource.delivery_method).toBeUndefined();
  });

  it("maps every supported update field", () => {
    const op = buildCampaignBudgetUpdateMutate(
      "customers/111/campaignBudgets/22",
      {
        name: "Renamed",
        amountMicros: 2_000_000,
        deliveryMethod: "ACCELERATED",
        explicitlyShared: true,
      },
    );
    expect(op.resource.name).toBe("Renamed");
    expect(op.resource.amount_micros).toBe(2_000_000);
    expect(op.resource.delivery_method).toBe(
      enums.BudgetDeliveryMethod.ACCELERATED,
    );
    expect(op.resource.explicitly_shared).toBe(true);
  });
});

describe("buildCampaignBudgetRemoveMutate", () => {
  it("emits a remove op with only the resource_name", () => {
    const op = buildCampaignBudgetRemoveMutate(
      "customers/111/campaignBudgets/22",
    );
    expect(op.operation).toBe("remove");
    expect(op.resource).toEqual({
      resource_name: "customers/111/campaignBudgets/22",
    });
  });
});
