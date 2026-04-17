import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildCampaignCriterionRemoveMutate,
  buildDeviceModifierMutate,
  buildGeoTargetMutate,
  buildLanguageTargetMutate,
} from "../../src/mutate/campaign-criterion.js";

describe("buildGeoTargetMutate", () => {
  it("wires a geo_target_constant path with the given id", () => {
    const op = buildGeoTargetMutate({
      campaignResourceName: "customers/111/campaigns/22",
      geoTargetConstantId: "1023191",
    });
    expect(op.entity).toBe("campaign_criterion");
    expect(op.resource.location?.geo_target_constant).toBe(
      "geoTargetConstants/1023191",
    );
    expect(op.resource.negative).toBe(false);
  });

  it("supports negative exclusion + bid modifier", () => {
    const op = buildGeoTargetMutate({
      campaignResourceName: "customers/111/campaigns/22",
      geoTargetConstantId: "2124",
      negative: true,
      bidModifier: 0.8,
    });
    expect(op.resource.negative).toBe(true);
    expect(op.resource.bid_modifier).toBe(0.8);
  });
});

describe("buildLanguageTargetMutate", () => {
  it("wires a language_constant path", () => {
    const op = buildLanguageTargetMutate({
      campaignResourceName: "customers/111/campaigns/22",
      languageConstantId: "1000",
    });
    expect(op.resource.language?.language_constant).toBe("languageConstants/1000");
  });
});

describe("buildDeviceModifierMutate", () => {
  it("rejects out-of-range modifiers", () => {
    expect(() =>
      buildDeviceModifierMutate({
        campaignResourceName: "customers/111/campaigns/22",
        device: "MOBILE",
        bidModifier: 20,
      }),
    ).toThrowError(/0.0 and 10.0/);
  });

  it("maps device to the upstream enum", () => {
    const op = buildDeviceModifierMutate({
      campaignResourceName: "customers/111/campaigns/22",
      device: "MOBILE",
      bidModifier: 1.2,
    });
    expect(op.resource.device?.type).toBe(enums.Device.MOBILE);
    expect(op.resource.bid_modifier).toBe(1.2);
  });
});

describe("buildCampaignCriterionRemoveMutate", () => {
  it("emits a remove op", () => {
    const op = buildCampaignCriterionRemoveMutate(
      "customers/111/campaignCriteria/22~5",
    );
    expect(op.operation).toBe("remove");
  });
});
