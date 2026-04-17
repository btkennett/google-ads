/**
 * Dependency ordering for MutateOperation batches.
 *
 * Google Ads applies every operation in a single `mutateResources` call
 * atomically. Temporary resource names (negative IDs) are resolved
 * in-request — but only if the creating operation appears before the
 * referencing one. `buildMutateBatch` uses this table to stable-sort a
 * heterogeneous batch while preserving caller order within the same tier.
 *
 * Lower priority number = applied earlier.
 */

import type { fields } from "google-ads-api";

export type Entity = fields.Resource;

/**
 * Priority table. Entities not listed default to priority 100 (applied
 * last); callers may pass exotic entity types as-is without breakage.
 */
export const ENTITY_PRIORITY: Readonly<Partial<Record<Entity, number>>> = {
  campaign_budget: 10,
  conversion_action: 15,
  campaign: 20,
  campaign_criterion: 25,
  ad_group: 30,
  ad_group_criterion: 40,
  ad_group_ad: 50,
  campaign_conversion_goal: 60,
};

export const DEFAULT_PRIORITY = 100;

export function priorityFor(entity: Entity): number {
  return ENTITY_PRIORITY[entity] ?? DEFAULT_PRIORITY;
}
