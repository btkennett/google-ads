import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildAdGroupAdRemoveMutate,
  buildRsaAdMutate,
} from "../../src/mutate/ad-group-ad.js";

describe("buildRsaAdMutate", () => {
  it("requires at least 3 headlines", () => {
    expect(() =>
      buildRsaAdMutate({
        adGroupResourceName: "customers/111/adGroups/44",
        headlines: [{ text: "a" }, { text: "b" }],
        descriptions: [{ text: "c" }, { text: "d" }],
        finalUrls: ["https://example.com"],
      }),
    ).toThrowError(/3 headlines/);
  });

  it("requires at least 2 descriptions", () => {
    expect(() =>
      buildRsaAdMutate({
        adGroupResourceName: "customers/111/adGroups/44",
        headlines: [{ text: "a" }, { text: "b" }, { text: "c" }],
        descriptions: [{ text: "d" }],
        finalUrls: ["https://example.com"],
      }),
    ).toThrowError(/2 descriptions/);
  });

  it("requires at least 1 final url", () => {
    expect(() =>
      buildRsaAdMutate({
        adGroupResourceName: "customers/111/adGroups/44",
        headlines: [{ text: "a" }, { text: "b" }, { text: "c" }],
        descriptions: [{ text: "d" }, { text: "e" }],
        finalUrls: [],
      }),
    ).toThrowError(/final URL/);
  });

  it("emits a create op with pinned assets and tracking template", () => {
    const op = buildRsaAdMutate({
      adGroupResourceName: "customers/111/adGroups/44",
      headlines: [
        { text: "Headline 1", pinnedField: "HEADLINE_1" },
        { text: "Headline 2" },
        { text: "Headline 3" },
      ],
      descriptions: [{ text: "Desc 1" }, { text: "Desc 2" }],
      finalUrls: ["https://startribune.com"],
      path1: "sports",
      path2: "twins",
      trackingUrlTemplate: "{lpurl}?utm_source=google",
    });
    expect(op.entity).toBe("ad_group_ad");
    expect(op.resource.status).toBe(enums.AdGroupAdStatus.PAUSED);
    expect(op.resource.ad?.responsive_search_ad?.headlines).toHaveLength(3);
    expect(op.resource.ad?.responsive_search_ad?.headlines?.[0]?.pinned_field).toBe(
      enums.ServedAssetFieldType.HEADLINE_1,
    );
    expect(op.resource.ad?.responsive_search_ad?.path1).toBe("sports");
    expect(op.resource.ad?.tracking_url_template).toBe("{lpurl}?utm_source=google");
  });
});

describe("buildAdGroupAdRemoveMutate", () => {
  it("emits a remove op", () => {
    const op = buildAdGroupAdRemoveMutate("customers/111/adGroupAds/44~77");
    expect(op.operation).toBe("remove");
  });
});
