/**
 * Batch orchestration — orders a heterogeneous set of MutateOperation
 * entries so dependent resources (campaign → ad_group → ad_group_criterion)
 * land in the right sequence within a single atomic call.
 *
 * Sort is stable: operations at the same priority tier preserve their
 * caller-supplied order. This matters when a caller submits two campaigns
 * in explicit order and expects operation[0] to resolve before operation[1].
 */

import type { MutateOperation } from "google-ads-api";
import { priorityFor } from "./ordering.js";

export function buildMutateBatch<T>(
  ops: readonly MutateOperation<T>[],
): MutateOperation<T>[] {
  return ops
    .map((op, index) => ({ op, index, priority: priorityFor(op.entity) }))
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.index - b.index;
    })
    .map(({ op }) => op);
}
