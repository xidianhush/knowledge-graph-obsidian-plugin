import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const out = new URL('../../.local/phase4/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const name of ['automerge', 'yjs']) {
  // Use the self-contained WASM entry so a browser can load one offline file.
  const alias =
    name === 'automerge'
      ? {
          '@automerge/automerge': fileURLToPath(
            new URL(
              './node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_base64.js',
              import.meta.url,
            ),
          ),
        }
      : {};
  const bundle = await build({
    alias,
    stdin: {
      resolveDir: fileURLToPath(new URL('.', import.meta.url)),
      contents: 'import {' + name + '} from "./' + name + '.mjs";globalThis.factory=' + name + ';',
    },
    platform: 'browser',
    target: 'es2022',
    format: 'iife',
    bundle: true,
    minify: true,
    write: false,
  });
  const code = bundle.outputFiles[0].contents;
  console.log(name, code.length, gzipSync(code).length);
  writeFileSync(new URL(name + '.js', out), code);
}
