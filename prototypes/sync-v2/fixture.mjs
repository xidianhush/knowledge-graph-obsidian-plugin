import { scopedCheckpoint } from '../../src/sync/scoped-host-bridge.mjs';
import assert from 'node:assert/strict';
import { buildGraph } from '../../dist/pipeline.mjs';
import { createLayoutModel } from '../../dist/graph-core.mjs';
import { createGraphBasis } from '../../src/sync/graph-basis.mjs';
import { createScopeContract } from '../../src/sync/scope-contract.mjs';
import { packSchema3Operation } from '../../src/sync/wire-prototype.mjs';
import { planScopedHistory } from '../../src/sync/scoped-history.mjs';
import { planLayoutRepair, repairOperation } from '../../src/sync/layout-repair.mjs';

const vault = 'a'.repeat(32);
export const id = (n) => n.toString(16).padStart(32, '0');
const empty = { schemaVersion: 3, revision: 0, groups: {}, structures: {} };
function text(i) {
  if (i === 1)
    return ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth']
      .map(
        (title, k) =>
          '# ' +
          title +
          '\n' +
          Array.from(
            { length: k === 0 ? 27 : 22 },
            (_, j) =>
              (k === 0 && j >= 2 ? '### ' : '## ') +
              (k >= 4 && j === 0 ? 'Repeated' : 'Child ' + k + '-' + j) +
              '\n',
          ).join(''),
      )
      .join('');
  const count = i >= 114 ? 31 + Number(i < 116) : i >= 2 && i <= 6 ? 5 : i < 64 ? 28 : 27;
  return Array.from({ length: count }, (_, j) => '# Section ' + j + '\n').join('');
}
export async function fixture(size = 114, rename = false) {
  const files = Array.from({ length: size }, (_, i) => ({
    path:
      (i < 114 ? 'Example/F' + (i % 4) + '/S' + (Math.floor(i / 4) % 5) : 'Projects/Extra') +
      '/' +
      i +
      '.md',
    text: rename && i === 1 ? text(i).replace('# First', '# Firsx') : text(i),
  }));
  const contract = createScopeContract({
    include: size > 114 ? ['Example/**', 'Projects/**'] : ['Example/**'],
  });
  const build = () => buildGraph({ files, config: contract.scope });
  const graph = build();
  const model = () =>
    createLayoutModel(structuredClone(graph.nodes), graph.meta.layout_root_radius);
  const m = model();
  const basis = await createGraphBasis({
    files,
    nodes: graph.nodes,
    compatibility: contract.compatibility,
  });
  const nodes = graph.nodes;
  const totals = [
    nodes.filter((n) => n.kind === 'note').length,
    nodes.filter((n) => n.kind === 'heading').length,
  ];
  if (size === 114 || size === 120) assert.deepEqual(totals, [size, size === 114 ? 3142 : 3330]);
  const groups = [
    ...files
      .slice(0, 4)
      .map((f) =>
        nodes.find(
          (n) =>
            n.kind === 'heading' && n.path === f.path && ['Second', 'Section 1'].includes(n.title),
        ),
      ),
    ...[0, 1, 2, 3].map((i) => nodes.find((n) => n.id === 'Example/F' + i + '/S0')),
    nodes.find((n) => n.id === 'Example/F0'),
  ].map((n) => m.groupKey(n.id));
  assert.equal(new Set(groups).size, 9);
  function change(index, theta) {
    const group = groups[index];
    if (theta === null) return { group, value: null };
    const { identity, ...record } = m.capture(group, true);
    for (const point of record.points) {
      const { x, y } = point;
      point.x = x * Math.cos(theta) - y * Math.sin(theta);
      point.y = x * Math.sin(theta) + y * Math.cos(theta);
    }
    return {
      group,
      value: { schemaVersion: 3, record, structures: identity ? { [record.note]: identity } : {} },
    };
  }
  function scope(n, parents = [], checkpoint = empty, intent = 'user') {
    return {
      kind: 'scope',
      id: id(n),
      parents: parents.map(id),
      protocol: 1,
      vault,
      origin: null,
      intent,
      contract,
      graphBasis: basis,
      checkpoint,
    };
  }
  function layout(n, parents, changes, intent = 'user') {
    const operation = packSchema3Operation({
      vault,
      id: id(n),
      parents: parents.filter((p) => p !== 1).map(id),
      changes,
    });
    return {
      protocol: 1,
      kind: 'layout',
      vault,
      id: id(n),
      parents: parents.map(id),
      scopeRef: id(1),
      graphBasis: basis,
      intent,
      operation,
    };
  }
  function plan(records, localGraphBasis = basis) {
    return planScopedHistory(records, { vault, localGraphBasis, createModelForScope: model });
  }
  const root = scope(1);
  const initial = layout(
    2,
    [1],
    groups.map((_, i) => change(i, 0.31)),
  );
  const history = (count) => [
    root,
    initial,
    ...Array.from({ length: count }, (_, i) =>
      layout(i + 3, [i + 2], [change(i % 9, (i + 1) / 91)]),
    ),
  ];
  return { root, basis, model, change, scope, layout, plan, groups, history, totals };
}

// A real repair and a scope checkpoint, each with its own causal parent.
export function recovery(old, renamed, expanded) {
  const records = old.history(0);
  const pending = old.layout(3, [2], [old.change(4, 0.46)]);
  records.push(pending);
  const source = old.plan(records).proposal;
  const repair = planLayoutRepair(source, renamed.model);
  assert.equal(repair.affected.length, 1);
  const successor = {
    ...pending,
    id: id(4),
    parents: [id(3)],
    graphBasis: renamed.basis,
    operation: repairOperation(source, repair.target, repair.affected, pending, id(4)),
  };
  const checkpoint = expanded.scope(
    5,
    [4],
    scopedCheckpoint(repair.target, { createModel: expanded.model }),
  );
  return { records: [...records, successor, checkpoint], source };
}
