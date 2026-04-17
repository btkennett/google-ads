import { describe, expect, it } from "vitest";
import { enums } from "google-ads-api";
import {
  buildAdGroupCriterionRemoveMutate,
  buildKeywordCriterionMutate,
  buildNegativeKeywordCriterionMutate,
} from "../../src/mutate/ad-group-criterion.js";

describe("buildKeywordCriterionMutate", () => {
  it("emits a create op with negative=false", () => {
    const op = buildKeywordCriterionMutate({
      adGroupResourceName: "customers/111/adGroups/44",
      text: "star tribune sports",
      matchType: "PHRASE",
      status: "ENABLED",
      cpcBidMicros: 500_000,
    });
    expect(op.entity).toBe("ad_group_criterion");
    expect(op.resource.negative).toBe(false);
    expect(op.resource.ad_group).toBe("customers/111/adGroups/44");
    expect(op.resource.keyword?.text).toBe("star tribune sports");
    expect(op.resource.keyword?.match_type).toBe(enums.KeywordMatchType.PHRASE);
    expect(op.resource.status).toBe(enums.AdGroupCriterionStatus.ENABLED);
    expect(op.resource.cpc_bid_micros).toBe(500_000);
  });
});

describe("buildNegativeKeywordCriterionMutate", () => {
  it("emits a create op with negative=true", () => {
    const op = buildNegativeKeywordCriterionMutate({
      adGroupResourceName: "customers/111/adGroups/44",
      text: "free",
      matchType: "BROAD",
    });
    expect(op.resource.negative).toBe(true);
    expect(op.resource.keyword?.text).toBe("free");
    expect(op.resource.keyword?.match_type).toBe(enums.KeywordMatchType.BROAD);
  });
});

describe("buildAdGroupCriterionRemoveMutate", () => {
  it("emits a remove op", () => {
    const op = buildAdGroupCriterionRemoveMutate(
      "customers/111/adGroupCriteria/44~55",
    );
    expect(op.operation).toBe("remove");
  });
});
