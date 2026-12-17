import * as Y from 'yjs';

export function yjs() {
  let doc = new Y.Doc();
  const map = () => doc.getMap('data');
  return {
    set(key, bytes) {
      let update;
      const capture = (u) => {
        update = u;
      };
      doc.on('update', capture);
      try {
        map().set(key, bytes);
      } finally {
        doc.off('update', capture);
      }
      return update;
    },
    apply(update) {
      Y.applyUpdate(doc, update);
    },
    get: (key) => map().get(key),
    values: (key) => [map().get(key)],
    keys: () => Array.from(map().keys()),
    snapshot: () => Y.encodeStateAsUpdate(doc),
    restore(bytes) {
      doc.destroy();
      doc = new Y.Doc();
      Y.applyUpdate(doc, bytes);
    },
    close() {
      doc.destroy();
    },
  };
}
