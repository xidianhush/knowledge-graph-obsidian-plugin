// Versioned parent-local positions. Display geometry and automatic layout stay separate.
// Schema 3 keeps each note's heading identity once, shared by every group of that note;
// group records hold only shape/points plus a path-independent outline digest guard.
function layoutDigest(entries) {
  // Stable, order-sensitive 64-bit-ish fingerprint over heading keys and duplicate lines.
  // Path components are relative to the note, so renaming a file or folder keeps it valid.
  const text = JSON.stringify(entries);
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16) + ':' + entries.length;
}

// Legacy records guard the whole note outline; convert it to the same relative form.
function layoutLegacyDigest(outline) {
  if (!Array.isArray(outline)) return null;
  const entries = [];
  for (const entry of outline) {
    if (!Array.isArray(entry) || typeof entry[0] !== 'string') return null;
    let relative = entry[0];
    try {
      const parts = JSON.parse(entry[0]);
      if (Array.isArray(parts) && parts.length === 3 && typeof parts[2] === 'string') relative = parts[2];
    } catch { return null; }
    entries.push([relative, entry[1] ?? null]);
  }
  return layoutDigest(entries);
}

// Legacy inline outlines lived on every shape entry. Keep them only when consistent.
function compactLayoutRecord(record) {
  if (!record || typeof record !== 'object' || !Array.isArray(record.shape)) return record;
  if (!record.shape.some(entry => entry && Object.hasOwn(entry, 'outline'))) return record;
  const outline = record.shape[0]?.outline ?? null;
  if (!record.shape.every(entry => entry && JSON.stringify(entry.outline) === JSON.stringify(outline))) return null;
  return { ...record, outline, shape: record.shape.map(({ outline: _, ...entry }) => entry) };
}

function layoutSameShape(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const left = a[i], right = b[i];
    if (!left || !right || left.id !== right.id || left.r !== right.r) return false;
  }
  return true;
}

// The note a saved group belongs to, derived from durable references only.
function layoutNoteKeyOf(record) {
  if (typeof record?.note === 'string') return record.note;
  const sample = Array.isArray(record?.identity) && record.identity[0] && typeof record.identity[0].key === 'string'
    ? record.identity[0].key
    : Array.isArray(record?.outline) && record.outline[0] && typeof record.outline[0][0] === 'string'
      ? record.outline[0][0] : null;
  if (!sample) return null;
  try {
    const parts = JSON.parse(sample);
    if (!Array.isArray(parts) || parts.length !== 3) return null;
    return parts[0] === 'heading' ? JSON.stringify(['note', parts[1], '']) : parts[0] === 'note' ? sample : null;
  } catch { return null; }
}

function layoutRecordToken(record) {
  if (!record) return null;
  if (Object.hasOwn(record, 'structure')) return record.structure ?? null;
  if (record.outline != null) return layoutLegacyDigest(record.outline);
  return null;
}

// Canonical schema-3 form of persisted layout data (legacy groups are migrated lazily).
function layoutCanonical(data) {
  const groups = data && typeof data.groups === 'object' && !Array.isArray(data.groups) ? structuredClone(data.groups) : {};
  const structures = data && typeof data.structures === 'object' && !Array.isArray(data.structures) ? structuredClone(data.structures) : {};
  for (const [key, value] of Object.entries(groups)) {
    const record = compactLayoutRecord(value);
    if (!record || typeof record !== 'object' || !Array.isArray(record.shape)) { groups[key] = value; continue; }
    const note = layoutNoteKeyOf(record);
    if (Array.isArray(record.identity) && note && !structures[note]) structures[note] = structuredClone(record.identity);
    if (!Array.isArray(record.identity) && !Object.hasOwn(record, 'outline')) continue;
    const clean = { shape: record.shape };
    if (Array.isArray(record.points)) clean.points = record.points;
    if (record.repair) clean.repair = record.repair;
    if (note) {
      clean.note = note;
      const structure = layoutRecordToken(record);
      if (structure != null) clean.structure = structure;
    } else if (Array.isArray(record.identity)) clean.identity = record.identity;
    groups[key] = clean;
  }
  return { groups, structures };
}

// Shared-file serialization may reorder object keys. Preserve local history for
// an exact content echo; array order and every coordinate remain significant.
function layoutSameValue(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && layoutSameValue(a[key], b[key]));
}

function layoutPutRecord(layout, key, value) {
  const record = compactLayoutRecord(value);
  if (!record || typeof record !== 'object' || !Array.isArray(record.shape)) { layout.groups[key] = value; return; }
  const note = layoutNoteKeyOf(record);
  const clean = { shape: record.shape };
  if (Array.isArray(record.points)) clean.points = record.points;
  if (record.repair) clean.repair = record.repair;
  if (note) {
    if (Array.isArray(record.identity)) layout.structures[note] = structuredClone(record.identity);
    clean.note = note;
    const structure = layoutRecordToken(record);
    if (structure != null) clean.structure = structure;
  } else if (Array.isArray(record.identity) && record.identity.length) clean.identity = record.identity;
  layout.groups[key] = clean;
}

// Drop identity entries no saved group (or undo/redo snapshot) can reference again.
function layoutTrimStructures(layout, snapshots) {
  const keep = new Set();
  const collect = groups => {
    for (const record of Object.values(groups || {})) if (record && typeof record.note === 'string') keep.add(record.note);
  };
  collect(layout.groups);
  for (const snapshot of snapshots) collect(snapshot?.groups);
  layout.structures = Object.fromEntries(Object.entries(layout.structures).filter(([key]) => keep.has(key)));
  return layout;
}

function createLayoutModel(nodes, rootRadius) {
  const byId = new Map(nodes.map(n => [n.id, n]));
  const keyOf = n => JSON.stringify([n.kind, n.path || n.id,
    n.kind === 'heading' ? n.id.slice((n.note || '').length) : '']);
  const keys = new Map(nodes.map(n => [n.id, keyOf(n)]));
  const root = { x: 0, y: 0, r: rootRadius || 1000 };
  const baseline = new Map(nodes.map(n => [n.id, { x: n.x, y: n.y }]));
  const groups = new Map(), children = new Map(), headingsByNote = new Map();
  for (const n of nodes) {
    const parent = byId.get(n.parent), key = parent ? keys.get(parent.id) : 'root';
    if (!groups.has(key)) groups.set(key, { key, parent, nodes: [] });
    groups.get(key).nodes.push(n);
    if (!children.has(n.parent)) children.set(n.parent, []);
    children.get(n.parent).push(n);
    if (n.kind === 'heading') {
      if (!headingsByNote.has(n.note)) headingsByNote.set(n.note, []);
      headingsByNote.get(n.note).push(n);
    }
  }
  // Identity and outline guards are note-scoped; one copy serves every group of the note.
  const identities = new Map(), digests = new Map(), noteKeys = new Map();
  for (const [noteId, headings] of headingsByNote) {
    headings.sort((a, b) => a.line - b.line);
    const noteNode = byId.get(noteId);
    let noteKey = noteNode ? keys.get(noteId) : null;
    if (!noteKey) {
      const parts = JSON.parse(keys.get(headings[0].id));
      noteKey = JSON.stringify(['note', parts[1], '']);
    }
    noteKeys.set(noteId, noteKey);
    identities.set(noteKey, headings.map(n => ({ key: keys.get(n.id), title: n.title,
      parent: keys.get(n.parent), level: n.level, evidence: n.layoutEvidence })));
    const counts = new Map();
    for (const n of headings) counts.set(n.title, (counts.get(n.title) || 0) + 1);
    // Duplicate headings lack durable identity: include their lines as an extra
    // conservative guard. Unique headings survive ordinary body line insertions.
    digests.set(noteId, layoutDigest(headings.map(n => [(n.id || '').slice((n.note || '').length),
      counts.get(n.title) > 1 ? n.line : null])));
  }
  for (const g of groups.values()) {
    g.nodes.sort((a, b) => keys.get(a.id).localeCompare(keys.get(b.id)));
    g.shape = g.nodes.map(n => ({ id: keys.get(n.id), r: +(n.r / (g.parent || root).r).toFixed(8) }));
    const noteId = g.nodes[0]?.kind === 'heading' ? g.nodes[0].note : null;
    g.note = noteId ? noteKeys.get(noteId) || null : null;
    g.structureId = noteId ? digests.get(noteId) ?? null : null;
  }
  // The sender's locale determines the order of older checkpoints. Match by
  // exact key; keep radius and point checks paired in the sender's order.
  const appliedOrder = new Map();
  function inRecordOrder(group, record) {
    const shape = record?.shape;
    if (!Array.isArray(shape) || shape.length !== group.nodes.length ||
        shape.length > 128 || layoutSameShape(shape, group.shape)) return group;
    const byKey = new Map(group.shape.map((s, i) => [s.id, i]));
    const ordered = [], localShape = [];
    for (const entry of shape) {
      const index = byKey.get(entry?.id);
      if (index === undefined || group.shape[index].r !== entry.r) return group;
      byKey.delete(entry.id);
      ordered.push(group.nodes[index]);
      localShape.push(group.shape[index]);
    }
    return { ...group, nodes: ordered, shape: localShape };
  }
  const tokenOf = record => layoutRecordToken(record);
  const compatible = (record, g) => !!record && layoutSameShape(record.shape, g.shape) &&
    tokenOf(record) === g.structureId;
  function translate(n, dx, dy) {
    const stack = [n];
    while (stack.length) {
      const child = stack.pop(); child.x += dx; child.y += dy;
      stack.push(...(children.get(child.id) || []));
    }
  }
  function groupKey(id) { const n = byId.get(id); return n ? (keys.get(n.parent) || 'root') : null; }
  function capture(key, includeAutomatic = false) {
    const g = appliedOrder.get(key) || groups.get(key); if (!g) return null;
    const p = g.parent || root, bp = g.parent ? baseline.get(p.id) : root;
    const points = g.nodes.map(n => ({ id: keys.get(n.id), x: (n.x - p.x) / p.r, y: (n.y - p.y) / p.r }));
    const changed = points.some((point, i) => {
      const b = baseline.get(g.nodes[i].id);
      return Math.hypot(point.x - (b.x - bp.x) / p.r, point.y - (b.y - bp.y) / p.r) > 1e-9;
    });
    if (!changed && !includeAutomatic) return null;
    const record = { shape: structuredClone(g.shape), points };
    if (g.note) {
      record.note = g.note; record.structure = g.structureId;
      // Transient: the store promotes this into the shared per-note table before writing.
      record.identity = structuredClone(identities.get(g.note) || null);
    }
    return record;
  }
  // Conservatively recognize a single rename in an otherwise unchanged outline.
  // Identity follows a verified alias chain saved with each note, across cold loads.
  let repairBudget = 0;
  function validDisks(disks, tolerance) {
    for (let i = 0; i < disks.length; i++) {
      if (--repairBudget < 0) return false;
      const a = disks[i];
      if (!Number.isFinite(a.x + a.y + a.r) || a.r <= 0 || Math.hypot(a.x, a.y) + a.r > 1 + tolerance) return false;
      for (let j = 0; j < i; j++) { if (--repairBudget < 0) return false; if (Math.hypot(a.x - disks[j].x, a.y - disks[j].y) < a.r + disks[j].r - tolerance) return false; }
    }
    return true;
  }
  // Radii are rebuild-dependent: a sibling whose radius grew can push its saved
  // disk past the parent edge or into a neighbour by a few 1e-4 even though the
  // layout itself is unchanged. Applying that record would fail the geometry
  // guard and stall synchronization, so separate only the offending points; the
  // displacement stays around a pixel on the 1000-radius root.
  function fitPoints(points, g) {
    const p = g.parent || root, tolerance = Math.max(1e-8, .002 / p.r);
    const fitted = points.map(point => ({ ...point }));
    // Only a rebuild's rounding drift is correctable here; a record whose centers
    // are genuinely out of bounds must stay unavailable instead of being clamped
    // into a fabricated layout.
    const limit = 5e-3;
    // Converge on half of the tolerance apply accepts, so the fitted result is a
    // fixed point: a later reconcile pass sees no violation and changes nothing.
    const clearance = tolerance / 2;
    const radii = g.nodes.map(n => n.r / p.r);
    for (let pass = 0; pass < 256; pass++) {
      let moved = false;
      for (let i = 0; i < fitted.length; i++) {
        for (let j = 0; j < i; j++) {
          const needed = radii[i] + radii[j] - clearance;
          const dx = fitted[i].x - fitted[j].x, dy = fitted[i].y - fitted[j].y;
          const distance = Math.hypot(dx, dy);
          if (distance >= needed) continue;
          if (needed >= 2) { const mid = (fitted[i].x + fitted[j].x) / 2; fitted[i].x = mid + 1; fitted[j].x = mid - 1; fitted[i].y = fitted[j].y = 0; moved = true; continue; }
          const push = (needed - distance) / 2 + 1e-9;
          const ux = distance > 0 ? dx / distance : 1, uy = distance > 0 ? dy / distance : 0;
          fitted[i].x += ux * push; fitted[i].y += uy * push;
          fitted[j].x -= ux * push; fitted[j].y -= uy * push;
          moved = true;
        }
      }
      // Separation may push a disk back out of the parent, so containment is
      // enforced last in every pass.
      for (let i = 0; i < fitted.length; i++) {
        const distance = Math.hypot(fitted[i].x, fitted[i].y);
        if (distance + radii[i] > 1 + clearance) {
          const scale = Math.max(0, Math.min(1, (1 + clearance - radii[i]) / distance || 0));
          fitted[i].x *= scale; fitted[i].y *= scale; moved = true;
        }
      }
      if (!moved) break;
    }
    if (fitted.some((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y) > limit)) return null;
    return fitted;
  }
  function repairGroup(g, record, old, current, scopeChange) {
    if (!Array.isArray(record.points) || !Array.isArray(record.shape) || g.nodes.length > 256) return null;
    const p = g.parent || root, tolerance = Math.max(1e-8, .002 / p.r);
    if (tolerance > .002) return null;
    const previous = new Map(record.shape.map(n => [n.id, n.r]));
    if (record.points.length !== previous.size || new Set(record.points.map(n => n.id)).size !== previous.size ||
      !validDisks(record.points.map(n => ({ ...n, r: previous.get(n.id) })), .002)) return null;
    const points = new Map(record.points.map(n => [n.id, n]));
    if (g.nodes.some(n => n.kind === 'heading')) {
      if (!Array.isArray(old) || !current || !old.every(n => n && typeof n.key === 'string')) return null;
      const a = new Map(old.map(n => [n.key, n])), b = new Map(current.map(n => [n.key, n]));
      const counts = items => { const c = new Map(); for (const n of items) c.set(n.title, (c.get(n.title) || 0) + 1); return c; };
      const ac = counts(old), bc = counts(current);
      // A partial match (deleted or renamed headings) is safe only while every
      // unmatched entry has a unique label, so its saved position cannot belong
      // to a duplicate sibling. Duplicates that are still matched exactly keep
      // their conservative evidence guard below.
      const ambiguous = (items, counterpart) => items.some(n => n && ac.get(n.title) > 1 && !counterpart.has(n.key));
      if (!old.every(n => b.has(n.key)) && ambiguous(old, b)) return null;
      if (!current.every(n => a.has(n.key)) && ambiguous(current, a)) return null;
      // Simultaneous removal and addition is only a rename when the paired
      // section bodies did not change; a heading whose content changed is not
      // evidence that the old heading became the new one, so its position stays
      // unclaimed. A section that is empty on both sides has no body to compare,
      // so it may only pair positionally inside an anchored note.
      if (!old.every(n => b.has(n.key)) && !current.every(n => a.has(n.key))) {
        const anchored = old.length > 1 || (typeof old[0].evidence === 'string' && !old[0].evidence.startsWith('0:'));
        if (!anchored) return null;
        const removed = old.filter(n => !b.has(n.key)), added = current.filter(n => !a.has(n.key));
        const paired = Math.min(removed.length, added.length);
        for (let i = 0; i < paired; i++) {
          const left = removed[i], right = added[i];
          if (left.level !== right.level) return null;
          const leftBody = typeof left.evidence === 'string' && !left.evidence.startsWith('0:');
          const rightBody = typeof right.evidence === 'string' && !right.evidence.startsWith('0:');
          if (leftBody !== rightBody) return null;
          if (leftBody && left.evidence !== right.evidence) return null;
        }
      }
      for (const n of old) {
        const next = b.get(n.key); if (!next) continue;
        if (n.parent !== next.parent || n.level !== next.level || n.title !== next.title) return null;
        // Duplicate titles keep the same conservative evidence guard, but an
        // empty section (evidence "0:...") is still a stable value: two equal
        // empty duplicates stay interchangeable after unrelated edits, so only
        // reject when the values themselves differ or are missing.
        if ((ac.get(n.title) > 1 || bc.get(n.title) > 1) && (ac.get(n.title) !== bc.get(n.title) || typeof n.evidence !== 'string' || n.evidence !== next.evidence)) return null;
      }
      // No reuse of a duplicate suffix if a preceding equal heading was removed.
      for (const n of g.nodes) if (points.has(keys.get(n.id)) && !a.has(keys.get(n.id))) return null;
    }
    let count = 0; const stack = [...g.nodes];
    while (stack.length) { const n = stack.pop(); if (++count > 5000) return null; stack.push(...(children.get(n.id) || [])); }
    const disks = g.nodes.map(n => {
      const id = keys.get(n.id), saved = points.get(id);
      return { id, x: saved?.x ?? (n.x - p.x) / p.r, y: saved?.y ?? (n.y - p.y) / p.r, r: n.r / p.r, weight: saved ? 0.1 : 1 };
    });
    if (!disks.some(n => points.has(n.id))) return null;
    // First place new elements into free space with all existing centers fixed.
    const placed = disks.filter(n => points.has(n.id));
    for (const n of disks.filter(n => !points.has(n.id))) {
      if (!validDisks([...placed, n], tolerance)) {
        const radius = Math.max(0, 1 - n.r);
        for (let sample = 0; sample < 192 && repairBudget > 0; sample++) {
          const distance = radius * Math.sqrt(sample / 191), angle = sample * 2.399963229728653;
          const trial = { ...n, x: distance * Math.cos(angle), y: distance * Math.sin(angle) };
          if (validDisks([...placed, trial], tolerance)) { n.x = trial.x; n.y = trial.y; break; }
        }
      }
      placed.push(n);
    }
    // Bounded weighted projection: established elements resist displacement.
    // A scope change can leave a nearly settled group just outside tolerance
    // after 128 passes. Give it a bounded extension before repacking. The wider
    // tolerance only selects work; all output still passes the original guard.
    const passCost = disks.length * disks.length;
    const extraPasses = scopeChange ? Math.min(128, Math.floor(8192 / passCost)) : 0;
    for (let iteration = 0; iteration < 128 + extraPasses && repairBudget > 0 && !validDisks(disks, tolerance); iteration++) {
      if (iteration === 128 && (repairBudget < (extraPasses + 3) * passCost ||
          !validDisks(disks, tolerance * 8))) break;
      for (const n of disks) { const d = Math.hypot(n.x, n.y), limit = 1 - n.r; if (d > limit && d > 0) { n.x *= limit / d; n.y *= limit / d; } }
      for (let i = 0; i < disks.length && repairBudget > 0; i++) for (let j = 0; j < i && repairBudget > 0; j++) {
        repairBudget--;
        const a = disks[i], b = disks[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), over = a.r + b.r - d;
        if (over <= 0) continue; if (d < 1e-12) { dx = 1; dy = 0; d = 1; }
        const aw = a.weight / (a.weight + b.weight), bw = 1 - aw;
        a.x -= dx / d * over * aw; a.y -= dy / d * over * aw; b.x += dx / d * over * bw; b.y += dy / d * over * bw;
      }
    }
    if (!validDisks(disks, tolerance)) {
      // Weighted projection can stall at the boundary after an insertion.
      // The current packing is a bounded fallback; rotate it to minimize the
      // squared displacement of surviving centers, then validate it normally.
      const packed = g.nodes.map(n => ({ id: keys.get(n.id), x: (n.x - p.x) / p.r,
        y: (n.y - p.y) / p.r, r: n.r / p.r }));
      let dot = 0, cross = 0;
      for (const n of packed) { const oldPoint = points.get(n.id); if (oldPoint) {
        dot += n.x * oldPoint.x + n.y * oldPoint.y;
        cross += n.x * oldPoint.y - n.y * oldPoint.x;
      } }
      const angle = Math.atan2(cross, dot), c = Math.cos(angle), s = Math.sin(angle);
      const aligned = packed.map(n => ({ ...n, x: n.x * c - n.y * s, y: n.x * s + n.y * c }));
      if (!validDisks(aligned, tolerance)) return null;
      disks.splice(0, disks.length, ...aligned);
    }
    const moved = disks.filter(n => points.has(n.id) && Math.hypot(n.x - points.get(n.id).x, n.y - points.get(n.id).y) > 1e-8).length;
    const repaired = {
      shape: structuredClone(g.shape),
      points: disks.map(({ id, x, y }) => ({ id, x, y })),
      repair: { moved, added: disks.filter(n => !points.has(n.id)).length },
    };
    if (g.note) { repaired.note = g.note; repaired.structure = g.structureId; }
    return repaired;
  }
  // A note starting at H2 may acquire an H1 above its entire outline (or
  // lose it on undo). Match the complete subtree, never just row positions.
  function outlineMove(note, old, current) {
    if (!Array.isArray(old) || !current || old.length === current.length) return null;
    const adding = old.length < current.length;
    const [flat, expanded] = adding ? [old, current] : [current, old];
    if (flat.length < 2 || !old.every(n => n && typeof n.key === 'string' && typeof n.title === 'string')) return null;
    const byTitle = new Map(expanded.map((n, i) => [n.title, i]));
    if (byTitle.size !== expanded.length) return null;
    const start = byTitle.get(flat[0].title);
    if (!start) return null;
    const parent = expanded[start - 1], end = start + flat.length;
    if (end > expanded.length || expanded[end]?.level > parent.level) return null;
    const ids = new Map([[note, parent.key]]);
    let roots = 0, anchors = 0;
    for (let i = 0; i < flat.length; i++) {
      const a = flat[i], b = expanded[start + i];
      if (a.title !== b.title || a.level !== b.level || a.level <= parent.level ||
          typeof a.evidence !== 'string' || a.evidence !== b.evidence ||
          ids.has(a.key) || ids.get(a.parent) !== b.parent) return null;
      if (a.parent === note) roots++;
      if (!a.evidence.startsWith('0:')) anchors++;
      ids.set(a.key, b.key);
    }
    if (roots < 2 || anchors < 2) return null;
    return adding ? ids : new Map([...ids].map(([a, b]) => [b, a]));
  }
  // Inserting a heading midway through a note can reparent the following
  // sections. The group itself must move intact: no child is assigned to a
  // different saved parent. Remove the one extra row to check both directions.
  function insertedAncestorMove(note, old, current) {
    if (!Array.isArray(old) || !current || Math.abs(old.length - current.length) !== 1 ||
        !old.every(n => n && typeof n.key === 'string' && typeof n.title === 'string')) return null;
    const adding = old.length < current.length;
    const [short, long] = adding ? [old, current] : [current, old];
    if (new Set(long.map(n => n.title)).size !== long.length) return null;
    const at = short.findIndex((n, i) => n.title !== long[i].title);
    if (at < 0) return null;
    const extra = long[at], ids = new Map([[note, note]]);
    let anchors = 0;
    for (let i = 0; i < short.length; i++) {
      const a = short[i], b = long[i < at ? i : i + 1];
      if (a.title !== b.title || a.level !== b.level || ids.has(a.key)) return null;
      if (ids.get(a.parent) !== b.parent && b.parent !== extra.key) return null;
      if (a.key !== b.key) {
        if (i < at || typeof a.evidence !== 'string' || a.evidence !== b.evidence) return null;
        if (!a.evidence.startsWith('0:')) anchors++;
      }
      ids.set(a.key, b.key);
    }
    if (anchors < 2) return null;
    return adding ? ids : new Map([...ids].map(([a, b]) => [b, a]));
  }
  function reconcile(input, { scopeChange = false } = {}) {
    const fromData = !!input && typeof input === 'object' && !Array.isArray(input) &&
      typeof input.groups === 'object' && input.groups !== null;
    const records = fromData ? input.groups : (input || {});
    const savedStructures = fromData && input.structures && typeof input.structures === 'object' && !Array.isArray(input.structures)
      ? input.structures : {};
    repairBudget = 250000; // Shared across groups; exhausted work falls back locally.
    const output = {}, structures = {}, used = new Set(), refreshed = new Map(), moves = new Map();
    const keepWhole = () => ({ groups: structuredClone(records), structures: structuredClone(savedStructures) });
    const refresh = note => {
      if (typeof note !== 'string') return;
      let items = refreshed.get(note);
      if (items === undefined) { items = structuredClone(identities.get(note) || null); refreshed.set(note, items); }
      if (items) structures[note] = items;
    };
    for (const [oldKey, saved] of Object.entries(records)) {
      let key = oldKey;
      let record = compactLayoutRecord(structuredClone(saved));
      if (!record || typeof record !== 'object' || !Array.isArray(record.shape)) {
        if (used.has(oldKey)) return keepWhole();
        used.add(oldKey); output[oldKey] = record || saved; continue;
      }
      const note = layoutNoteKeyOf(record);
      const old = note && Array.isArray(savedStructures[note]) ? savedStructures[note]
        : Array.isArray(record.identity) ? record.identity : null;
      const current = note ? identities.get(note) || null : null;
      if (!moves.has(note)) {
        const whole = outlineMove(note, old, current);
        moves.set(note, { whole, partial: whole ? null : insertedAncestorMove(note, old, current) });
      }
      const { whole, partial } = moves.get(note);
      // Existing keys keep the established sibling insertion/removal rules.
      const move = whole ?? (!groups.has(oldKey) && partial?.has(oldKey) ? partial : null);
      if (move) {
        // An extra manual group on the wrapper itself cannot be discarded on
        // undo. Reject the whole move if any group or child lacks a destination.
        key = move.get(oldKey);
        const target = groups.get(key);
        if (!target || target.note !== note || used.has(key) || !Array.isArray(record.points) ||
            record.shape.length !== target.shape.length || record.points.length !== record.shape.length) return keepWhole();
        const radii = new Map(target.shape.map(s => [s.id, s.r]));
        for (let i = 0; i < record.shape.length; i++) {
          const s = record.shape[i], point = record.points[i], id = move.get(s?.id);
          if (!radii.has(id) || point?.id !== s.id) return keepWhole();
          // Radius rounding depends on the new parent. Use the rebuilt radius
          // by identity and keep the normal fit and geometry checks below.
          record.shape[i] = { id, r: radii.get(id) };
          record.points[i] = { ...point, id };
          radii.delete(id);
        }
        record.structure = target.structureId;
      }
      const mapping = new Map();
      if (Array.isArray(old) && old.every(n => n && typeof n.key === 'string' && typeof n.title === 'string') && current && old.length === current.length && old.length > 0) {
        const oldIndex = new Map(old.map((n, i) => [n.key, i])), newIndex = new Map(current.map((n, i) => [n.key, i]));
        const counts = items => { const c = new Map(); for (const n of items) c.set(n.title, (c.get(n.title) || 0) + 1); return c; };
        const oldCounts = counts(old), newCounts = counts(current);
        const nonempty = n => typeof n.evidence === 'string' && !n.evidence.startsWith('0:');
        const signatureCounts = items => {
          const m = new Map();
          for (const n of items) { const s = JSON.stringify([n.title, n.evidence]); m.set(s, (m.get(s) || 0) + 1); }
          return m;
        };
        const oldSignatures = signatureCounts(old), newSignatures = signatureCounts(current);
        // Duplicate labels require distinct nonempty section evidence. Position
        // alone cannot distinguish equal headings after insertion or reordering.
        // Identical *empty* duplicate sections are interchangeable, so a rename
        // elsewhere in such a note may still migrate: index mapping stays stable
        // as long as the counts of the identical signatures did not change.
        const distinguishable = items => {
          const titles = counts(items), signatures = new Set();
          for (const n of items) if (titles.get(n.title) > 1) {
            const signature = JSON.stringify([n.title, n.evidence]);
            if (!nonempty(n)) {
              if ((oldSignatures.get(signature) || 0) !== (newSignatures.get(signature) || 0)) return false;
              signatures.add(signature); continue;
            }
            if (signatures.has(signature)) return false;
            signatures.add(signature);
          }
          return true;
        };
        const differences = old.map((n, i) => n.title === current[i].title ? -1 : i).filter(i => i >= 0);
        const structure = old.every((n, i) => n.level === current[i].level &&
          (oldIndex.get(n.parent) ?? -1) === (newIndex.get(current[i].parent) ?? -1));
        const changed = differences[0];
        const evidence = old.every((n, i) => {
          const required = i === changed || oldCounts.get(n.title) > 1 || newCounts.get(current[i].title) > 1;
          return !required || (typeof n.evidence === 'string' && n.evidence === current[i].evidence);
        });
        // A solitary heading has no heading anchors: require nonempty body as
        // additional evidence, alongside identical note, level and parent.
        const anchored = old.length > 1 || nonempty(old[0]);
        const rename = differences.length === 1 && anchored && structure && evidence &&
          distinguishable(old) && distinguishable(current);
        if (rename) old.forEach((n, i) => mapping.set(n.key, current[i].key));
      }
      const mapValue = value => {
        if (typeof value === 'string') return mapping.get(value) || value;
        if (Array.isArray(value)) return value.map(mapValue);
        if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapValue(v)]));
        return value;
      };
      if (mapping.size) { key = mapping.get(key) || key; record = mapValue(record); }
      const local = groups.get(key);
      if (local && Array.isArray(record.shape)) {
        const group = inRecordOrder(local, record);
        // Aliases and membership changes can require reindexing legacy input.
        if (!layoutSameShape(record.shape, group.shape) ||
            (Array.isArray(record.points) && record.points.some((p, i) => p.id !== record.shape[i]?.id))) {
          record.shape.sort((a, b) => String(a.id).localeCompare(String(b.id)));
          if (Array.isArray(record.points)) record.points.sort((a, b) => String(a.id).localeCompare(String(b.id)));
        }
        // Verified correspondence covers the entire outline, including duplicate
        // suffix/line guards that can change when one duplicate is renamed.
        let final = null;
        if (!mapping.size || layoutSameShape(record.shape, group.shape)) {
          if (mapping.size) {
            // Verified correspondence covers the whole note: adopt the current shape
            // and the current outline guard for every group of that note.
            record.shape = structuredClone(group.shape);
            if (group.note) { record.note = group.note; record.structure = group.structureId; }
            else delete record.structure;
          }
          if (compatible(record, group)) {
            final = { shape: structuredClone(group.shape) };
            if (Array.isArray(record.points)) final.points = record.points;
            if (record.repair) final.repair = record.repair;
            if (group.note) {
              final.note = group.note;
              if (group.structureId != null) final.structure = group.structureId;
              refresh(group.note);
            }
          }
        }
        if (!final && !mapping.size) {
          // Outline changed (deleted or renamed headings): keep every surviving
          // heading's saved position and let the bounded repair place the rest.
          const repaired = repairGroup(group, record, old, current, scopeChange);
          if (repaired) { final = repaired; refresh(group.note); }
        }
        if (final) {
          if (Array.isArray(final.points) && final.points.length === group.nodes.length) {
            const fitted = fitPoints(final.points, group);
            if (fitted) final.points = fitted; else final = null;
          }
          if (final) { used.add(key); output[key] = final; continue; }
        }
      }
      if (move) return keepWhole();
      // Unverified records are returned untouched so a later build can recover them.
      if (used.has(oldKey)) return keepWhole();
      used.add(oldKey); output[oldKey] = structuredClone(saved);
      if (note && old && !structures[note]) structures[note] = structuredClone(old);
    }
    return { groups: output, structures };
  }
  function apply(input = {}) {
    const fromData = !!input && typeof input === 'object' && !Array.isArray(input) &&
      typeof input.groups === 'object' && input.groups !== null;
    const records = fromData ? input.groups : input;
    for (const n of nodes) Object.assign(n, baseline.get(n.id));
    let restored = 0, skipped = 0;
    const ordered = [...groups.values()].sort((a, b) => (a.parent?.depth || 0) - (b.parent?.depth || 0));
    appliedOrder.clear();
    for (const local of ordered) {
      if (!Object.hasOwn(records, local.key)) continue;
      const record = compactLayoutRecord(records[local.key]);
      const g = inRecordOrder(local, record), p = g.parent || root, tolerance = Math.max(1e-8, .002 / p.r);
      const points = record?.points;
      let valid = g.nodes.length <= 128 && compatible(record, g) && Array.isArray(points) && points.length === g.nodes.length;
      if (valid) for (let i = 0; i < points.length; i++) {
        const a = points[i], r = g.nodes[i].r / p.r;
        if (a.id !== keys.get(g.nodes[i].id) || !Number.isFinite(a.x) || !Number.isFinite(a.y) || Math.hypot(a.x, a.y) + r > 1 + tolerance) { valid = false; break; }
        for (let j = 0; j < i; j++) if (Math.hypot(a.x - points[j].x, a.y - points[j].y) < r + g.nodes[j].r / p.r - tolerance) valid = false;
      }
      if (!valid) { skipped++; continue; }
      if (g !== local) appliedOrder.set(g.key, g);
      points.forEach((point, i) => {
        const n = g.nodes[i]; translate(n, p.x + point.x * p.r - n.x, p.y + point.y * p.r - n.y);
      });
      restored++;
    }
    return { restored, skipped };
  }
  return { groupKey, capture, apply, reconcile, keys: () => [...groups.keys()] };
}

// One owner and one durable history per plugin, shared by all its views.
// write() must merge the supplied field into the latest settings in the host queue.
// 状态文案不缓存已翻译文本：store 只存稳定的 messageKey，state() 读取时再按当前语言
// 生成 message。这样语言切换后重新 state() 就是新语言，测试/宿主也能用 messageKey
// 做语言无关判断（messageKey 与字典 key 刻意解耦，见 LAYOUT_I18N_KEYS）。
const LAYOUT_I18N_KEYS = {
  'layout.idle': 'core.layout.message.idle',
  'layout.unsupported': 'core.layout.message.unsupported',
  'layout.saving': 'core.layout.message.saving',
  'layout.invalidated': 'core.layout.message.invalidated',
  'layout.unchanged': 'core.layout.message.unchanged',
  'layout.savedRepaired': 'core.layout.message.savedRepaired',
  'layout.saved': 'core.layout.message.saved',
  'layout.saveFailed': 'core.layout.message.saveFailed',
  'layout.busySaving': 'core.layout.message.busySaving',
  'layout.graphChanged': 'core.layout.message.graphChanged',
  'layout.busyOtherView': 'core.layout.busyOtherView',
};
function layoutMessageText(messageKey, vars) {
  return kgT(LAYOUT_I18N_KEYS[messageKey] || messageKey, vars);
}
function layoutError(messageKey) {
  return Object.assign(new Error(layoutMessageText(messageKey)), { code: messageKey });
}
function createLayoutStore(initial, write) {
  const usable = initial != null && [1, 2, 3].includes(initial.schemaVersion) && initial.groups &&
    typeof initial.groups === 'object' && !Array.isArray(initial.groups);
  let data = usable ? structuredClone(initial) : { schemaVersion: 3, revision: 0, groups: {}, structures: {} };
  if (!Object.hasOwn(data, 'groups')) data.groups = {};
  let owner = null, external = null, busy = 0, tail = Promise.resolve();
  let messageKey = 'layout.idle', messageVars = null;
  const setMessage = (key, vars = null) => { messageKey = key; messageVars = vars; };
  const undo = [], redo = [], listeners = new Set(), idleListeners = new Set();
  const unsupported = initial != null && !usable;
  if (unsupported) messageKey = 'layout.unsupported';
  const revision = value => Number.isSafeInteger(value) ? value : 0;
  function state() {
    return { schemaVersion: data.schemaVersion, revision: data.revision, groups: structuredClone(data.groups),
      busy: busy > 0, locked: owner !== null, canUndo: undo.length > 0, canRedo: redo.length > 0,
      message: layoutMessageText(messageKey, messageVars), messageKey, unsupported };
  }
  function emit() { for (const fn of listeners) fn(state()); }
  function acquire(token) {
    if (unsupported || busy || (owner !== null && owner !== token)) return false;
    owner = token; return true;
  }
  function release(token) {
    if (owner === token) owner = null;
    if (owner === null && !busy) for (const fn of idleListeners) fn();
  }
  // A receiver reserves the store only for the durable commit and view update.
  // The caller supplies exact graph validation and retains its own durable receipt.
  function reserveExternal(validate) {
    const token = {};
    if (typeof validate !== 'function' || !acquire(token)) return null;
    external = token;
    return {
      apply(snapshot) {
        if (external !== token || owner !== token || busy) throw layoutError('layout.busySaving');
        const checked = validate(snapshot);
        if (data.schemaVersion === 3 && layoutSameValue(layoutCanonical(data), layoutCanonical(checked))) return false;
        data = structuredClone(checked);
        undo.length = 0; redo.length = 0; setMessage('layout.idle');
        emit();
        return true;
      },
      release() {
        if (external !== token) return;
        external = null;
        release(token);
      },
    };
  }
  function run(token, transform, mode = 'edit') {
    if (unsupported) return Promise.reject(layoutError('layout.unsupported'));
    if (external) return Promise.reject(layoutError('layout.busySaving'));
    busy++; setMessage('layout.saving'); emit();
    const operation = tail.catch(() => {}).then(async () => {
      const current = layoutCanonical(data);
      const result = transform(structuredClone(current));
      if (result == null) {
        if (mode === 'invalidate') { undo.length = 0; redo.length = 0; setMessage('layout.invalidated'); }
        else setMessage('layout.unchanged');
        return;
      }
      const next = layoutTrimStructures({
        groups: result.groups && typeof result.groups === 'object' && !Array.isArray(result.groups) ? result.groups : {},
        structures: result.structures && typeof result.structures === 'object' && !Array.isArray(result.structures) ? result.structures : {},
      }, [...undo, ...redo]);
      if (data.schemaVersion === 3 && JSON.stringify(next) === JSON.stringify(current)) {
        if (mode === 'invalidate') { undo.length = 0; redo.length = 0; setMessage('layout.invalidated'); }
        else setMessage('layout.unchanged');
        return;
      }
      const updated = { schemaVersion: 3, revision: revision(data.revision) + 1, groups: next.groups, structures: next.structures };
      await write(updated);
      if (mode === 'undo') { redo.push(current); undo.pop(); }
      else if (mode === 'redo') { undo.push(current); redo.pop(); }
      else if (mode === 'invalidate' || mode === 'migrate') { undo.length = 0; redo.length = 0; }
      else { undo.push(current); if (undo.length > 50) undo.shift(); redo.length = 0; }
      data = updated;
      setMessage(mode === 'migrate' && Object.values(next.groups).some(g => g?.repair)
        ? 'layout.savedRepaired'
        : mode === 'invalidate' ? 'layout.invalidated' : 'layout.saved');
    }).catch(error => { setMessage('layout.saveFailed', { message: error.message }); throw error; })
      .finally(() => { busy--; release(token); emit(); });
    tail = operation; return operation;
  }
  function command(token, kind, key, value) {
    if (owner !== token && !acquire(token)) return Promise.reject(layoutError('layout.busyOtherView'));
    if (busy) { release(token); return Promise.reject(layoutError('layout.busySaving')); }
    return run(token, layout => {
      if (kind === 'undo') return undo.at(-1) || null;
      if (kind === 'redo') return redo.at(-1) || null;
      if (kind === 'reset-all') return { groups: {}, structures: {} };
      if (key == null) return null;
      if (value == null) delete layout.groups[key];
      else layoutPutRecord(layout, key, value);
      return layout;
    }, kind);
  }
  // Rename only identities with an explicit path mapping; no fuzzy heading match.
  function changePath(oldPath, newPath, folder, allowRename = true) {
    const matches = p => p === oldPath || (folder && p.startsWith(oldPath + '/'));
    function mapKey(key) {
      let parts; try { parts = JSON.parse(key); } catch { return key; }
      if (!Array.isArray(parts) || parts.length !== 3) return key;
      if (matches(parts[1])) { parts[1] = newPath + parts[1].slice(oldPath.length); return JSON.stringify(parts); }
      return key;
    }
    const touches = value => {
      if (typeof value === 'string') { try { const p = JSON.parse(value); return Array.isArray(p) && typeof p[1] === 'string' && matches(p[1]); } catch { return false; } }
      return value && typeof value === 'object' && Object.values(value).some(touches);
    };
    function migrate(value) {
      if (typeof value === 'string') return mapKey(value);
      if (Array.isArray(value)) return value.map(migrate);
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, migrate(v)]));
      return value;
    }
    const migrateRecord = (key, value) => {
      if (!touches(key) && !touches(value)) return value;
      if (!newPath) return touches(key) ? undefined : value;
      if (!allowRename) return undefined;
      const migrated = migrate(value);
      if (Array.isArray(migrated.shape)) migrated.shape.sort((a, b) => a.id.localeCompare(b.id));
      if (Array.isArray(migrated.points)) migrated.points.sort((a, b) => a.id.localeCompare(b.id));
      return migrated;
    };
    return run(null, layout => {
      const groups = {};
      for (const [key, value] of Object.entries(layout.groups)) {
        const migrated = migrateRecord(key, value);
        if (migrated !== undefined) groups[migrated === value ? key : mapKey(key)] = migrated;
      }
      const structures = {};
      for (const [key, value] of Object.entries(layout.structures)) {
        const migrated = migrateRecord(key, value);
        if (migrated !== undefined) structures[migrated === value ? key : mapKey(key)] = migrated;
      }
      return { groups, structures };
    }, 'invalidate');
  }
  return {
    state, acquire, release, command, changePath, reserveExternal,
    // Persistence/recovery needs the per-note identity tables omitted by HUD state.
    snapshot: () => structuredClone(data),
    reconcile(model, valid = () => true) { return unsupported ? Promise.resolve() : run(null, layout => valid() ? model.reconcile(layout) : null, 'migrate'); },
    settled: () => tail.catch(() => {}),
    subscribe(fn) { listeners.add(fn); fn(state()); return () => listeners.delete(fn); },
    onIdle(fn) { idleListeners.add(fn); return () => idleListeners.delete(fn); },
    clearHistory() { undo.length = 0; redo.length = 0; setMessage('layout.graphChanged'); emit(); },
  };
}
