import { describe, expect, it } from "vitest";
import type { MutateOperation } from "google-ads-api";
import { buildMutateBatch } from "../../src/mutate/batch.js";
import {
  DEFAULT_PRIORITY,
  ENTITY_PRIORITY,
  priorityFor,
} from "../../src/mutate/ordering.js";

function op(entity: string, tag: string): MutateOperation<{ tag: string }> {
  return {
    entity: entity as MutateOperation<{ tag: string }>["entity"],
    operation: "create",
    resource: { tag },
  };
}

describe("priorityFor", () => {
  it("returns the table value for a known entity", () => {
    expect(priorityFor("campaign_budget")).toBe(ENTITY_PRIORITY.campaign_budget);
  });
  it("defaults unknown entities to DEFAULT_PRIORITY", () => {
    expect(priorityFor("asset" as never)).toBe(DEFAULT_PRIORITY);
  });
});

describe("buildMutateBatch", () => {
  it("hoists campaign_budget before campaign", () => {
    const ordered = buildMutateBatch([
      op("campaign", "c1"),
      op("campaign_budget", "b1"),
    ]);
    expect(ordered.map((o) => o.entity)).toEqual([
      "campaign_budget",
      "campaign",
    ]);
  });

  it("hoists campaign before ad_group and ad_group_ad", () => {
    const ordered = buildMutateBatch([
      op("ad_group_ad", "a1"),
      op("ad_group", "g1"),
      op("campaign", "c1"),
    ]);
    expect(ordered.map((o) => o.entity)).toEqual([
      "campaign",
      "ad_group",
      "ad_group_ad",
    ]);
  });

  it("preserves caller order within the same priority tier (stable)", () => {
    const ordered = buildMutateBatch([
      op("campaign_budget", "b1"),
      op("campaign_budget", "b2"),
      op("campaign_budget", "b3"),
    ]);
    expect(ordered.map((o) => (o.resource as { tag: string }).tag)).toEqual([
      "b1",
      "b2",
      "b3",
    ]);
  });

  it("handles every entity in one scramble", () => {
    const ordered = buildMutateBatch([
      op("campaign_conversion_goal", "link"),
      op("ad_group_ad", "ad"),
      op("ad_group_criterion", "kw"),
      op("ad_group", "ag"),
      op("campaign_criterion", "geo"),
      op("campaign", "cmp"),
      op("conversion_action", "ca"),
      op("campaign_budget", "bud"),
    ]);
    expect(ordered.map((o) => o.entity)).toEqual([
      "campaign_budget",
      "conversion_action",
      "campaign",
      "campaign_criterion",
      "ad_group",
      "ad_group_criterion",
      "ad_group_ad",
      "campaign_conversion_goal",
    ]);
  });
});
