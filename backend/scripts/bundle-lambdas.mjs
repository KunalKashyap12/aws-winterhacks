import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const backendDir = resolve(__dirname, '..');

const handlers = [
  'dashboard',
  'events',
  'claims',
  'bundles',
  'admin',
  'streamReconcile',
];

await Promise.all(
  handlers.map(async (name) => {
    const outDir = resolve(backendDir, 'dist-sam', name);
    mkdirSync(outDir, { recursive: true });
    await build({
      entryPoints: [resolve(backendDir, 'src', 'handlers', `${name}.ts`)],
      bundle: true,
      minify: true,
      sourcemap: true,
      platform: 'node',
      target: 'node22',
      format: 'cjs',
      external: ['@aws-sdk/*'],
      outfile: resolve(outDir, 'index.js'),
    });
  }),
);
