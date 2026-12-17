import { cloneBoundedSyncJson } from './causal-prototype.mjs';
import { planScopedHistory } from './scoped-history.mjs';
import { probeSchema3Snapshot } from './layout-prototype.mjs';

const same = (a, b) =>
  JSON.stringify(cloneBoundedSyncJson(a)) === JSON.stringify(cloneBoundedSyncJson(b));
// The settings editor can leave an empty list where the original scope omitted it.
function normalized(contract) {
  const { exclude_rules = [], ...rest } = contract.scope;
  return { ...contract, scope: { ...rest, exclude_rules } };
}

// Reconstruct the last matching scope at its actual tip, including manual
// transactions after that scope's checkpoint. Never cross a decision or fork.
function priorLayout(accepted, cache, contract, prepared, eligible) {
  const known = new Map(accepted.recordRefs.map(({ id }) => [id, cache.get(id)]));
  const seen = new Set();
  let [id] = accepted.heads;
  while (id && !seen.has(id) && eligible.size) {
    seen.add(id);
    const tip = known.get(id);
    if (!tip) return;
    const root = tip.kind === 'scope' ? tip : known.get(tip.scopeRef);
    if (root?.kind !== 'scope') return;
    if (same(normalized(root.contract), normalized(contract))) {
      if (!same(tip.graphBasis, prepared.graphBasis)) return;
      const prefix = new Map(),
        todo = [tip.id];
      while (todo.length) {
        const parent = todo.pop();
        if (prefix.has(parent)) continue;
        const record = known.get(parent);
        if (!record) return;
        prefix.set(parent, record);
        todo.push(...record.parents);
      }
      // A scope tip already contains its whole checkpoint. Only replay history
      // when transactions authored after it are part of the desired layout.
      if (tip.kind === 'scope') return root.checkpoint;
      const plan = planScopedHistory([...prefix.values()], {
        vault: root.vault,
        createModelForScope: () => prepared.createModel(),
        localGraphBasis: prepared.graphBasis,
      });
      if (plan.kind === 'candidate' && !plan.needsMerge && plan.selectedScope.id === root.id)
        return plan.proposal;
      return;
    }
    if (tip.intent !== 'user') return;
    if (tip.kind === 'layout') {
      for (const { group } of tip.operation.changes) eligible.delete(group);
      const parents = tip.parents.filter((p) => p !== tip.scopeRef);
      if (parents.length > 1) return;
      id = parents[0] ?? tip.scopeRef;
    } else {
      if (tip.parents.length !== 1) return;
      id = tip.parents[0];
    }
  }
}

// Only the publisher restores centers. Readers still validate and consume
// the ordinary immutable checkpoint, including readers on previous versions.
export function restoreScopeCenters(accepted, cache, contract, prepared, current, next) {
  if (!accepted || accepted.heads.length !== 1 || !prepared.graphBasis) return next;
  const eligible = new Set(Object.keys(next.groups).filter((key) => current.groups[key]?.repair));
  if (
    !eligible.size ||
    !same(current.groups, accepted.snapshot.groups) ||
    !same(current.structures, accepted.snapshot.structures)
  )
    return next;
  const old = priorLayout(accepted, cache, contract, prepared, eligible);
  if (!old) return next;
  const groups = { ...next.groups };
  let changed = false;
  for (const key of eligible) {
    const from = old.groups[key],
      to = groups[key];
    if (
      !from?.points ||
      !to.points ||
      from.note !== to.note ||
      from.structure !== to.structure ||
      !same(from.shape, to.shape) ||
      same(from.points, to.points)
    )
      continue;
    if (from.note && !same(old.structures[from.note], next.structures[to.note])) continue;
    groups[key] = from;
    changed = true;
  }
  if (!changed) return next;
  const restored = { ...next, groups };
  return probeSchema3Snapshot(restored, () => prepared.createModel()).ok ? restored : next;
}
