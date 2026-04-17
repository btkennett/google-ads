import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildAdGroupMutate,
  buildAdGroupRemoveMutate,
  buildAdGroupUpdateMutate,
} from "../../src/mutate/ad-group.js";

describe("buildAdGroupMutate", () => {
  it("emits a create op wired to its campaign", () => {
    const op = buildAdGroupMutate({
      name: "Brand — Exact",
      campaignResourceName: "customers/111/campaigns/22",
      status: "ENABLED",
      cpcBidMicros: 1_500_000,
    });
    expect(op.entity).toBe("ad_group");
    expect(op.resource.name).toBe("Brand — Exact");
    expect(op.resource.status).toBe(enums.AdGroupStatus.ENABLED);
    expect(op.resource.campaign).toBe("customers/111/campaigns/22");
    expect(op.resource.cpc_bid_micros).toBe(1_500_000);
    expect(op.resource.type).toBe(enums.AdGroupType.SEARCH_STANDARD);
  });

  it("respects a custom type", () => {
    const op = buildAdGroupMutate({
      name: "Display",
      campaignResourceName: "customers/111/campaigns/22",
      status: "PAUSED",
      type: "DISPLAY_STANDARD",
    });
    expect(op.resource.type).toBe(enums.AdGroupType.DISPLAY_STANDARD);
  });
});

describe("buildAdGroupUpdateMutate", () => {
  it("patches only given fields", () => {
    const op = buildAdGroupUpdateMutate("customers/111/adGroups/44", {
      cpcBidMicros: 2_000_000,
    });
    expect(op.resource.cpc_bid_micros).toBe(2_000_000);
    expect(op.resource.name).toBeUndefined();
  });
});

describe("buildAdGroupRemoveMutate", () => {
  it("emits a remove op", () => {
    const op = buildAdGroupRemoveMutate("customers/111/adGroups/44");
    expect(op.operation).toBe("remove");
  });
});
