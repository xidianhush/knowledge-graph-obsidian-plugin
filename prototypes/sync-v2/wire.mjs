import { createHash } from 'node:crypto';
import { cloneBoundedSyncJson } from '../../src/sync/causal-prototype.mjs';
import { automerge, yjs } from './adapters.mjs';
export const engines = { current: null, automerge, yjs };
export const bytes = (v) => new TextEncoder().encode(JSON.stringify(cloneBoundedSyncJson(v)));
export const digest = (b) => createHash('sha256').update(b).digest('hex');
const parse = (b) => JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(b));
const envelope = (key, data) => ({ key, data, hash: digest(data) });

// Model immutable files. The filename identifies both the logical record and
// its payload digest. Never let a map overwrite evidence of an ID collision.
export function peer(factory) {
  const doc = factory?.(),
    files = new Map();
  function put(record) {
    const body = bytes(record),
      key = record.id + '.' + digest(body);
    if (files.has(key)) return files.get(key);
    const f = envelope(key, doc ? doc.set(key, body) : body);
    files.set(key, f);
    return f;
  }
  function receive(f) {
    if (digest(f.data) !== f.hash) throw Error('corrupt-file');
    if (files.get(f.key)?.hash === f.hash) return;
    doc?.apply(f.data);
    files.set(f.key, f);
  }
  function read() {
    const out = [];
    if (doc && doc.keys().length !== files.size) throw Error('incomplete-inventory');
    for (const { key, data } of files.values()) {
      const body = doc ? doc.get(key) : data;
      if (!body) throw Error('missing-dependency');
      const r = parse(body);
      if (r.id + '.' + digest(body) !== key) throw Error('wrong-record');
      out.push(r);
    }
    return out;
  }
  return { put, receive, read, close: () => doc?.close() };
}
export function use(factory, updates, fn) {
  const p = peer(factory);
  try {
    updates.forEach(p.receive);
    return fn(p);
  } finally {
    p.close();
  }
}
export function encode(factory, records) {
  return use(factory, [], (p) => records.map(p.put));
}
