// Same atomic bytes for every backend. No implicit JSON-string-to-text conversion.
import * as A from '@automerge/automerge';

export function automerge() {
  let doc = A.init();
  return {
    set(key, bytes) {
      doc = A.change(doc, { time: 0 }, (d) => {
        d[key] = bytes;
      });
      return A.getLastLocalChange(doc);
    },
    apply(update) {
      [doc] = A.applyChanges(doc, [update]);
    },
    get: (key) => doc[key],
    values: (key) => Object.values(A.getConflicts(doc, key) ?? { visible: doc[key] }),
    keys: () => Object.keys(doc),
    snapshot: () => A.save(doc),
    restore(bytes) {
      A.free(doc);
      doc = A.load(bytes);
    },
    close() {
      A.free(doc);
    },
  };
}
