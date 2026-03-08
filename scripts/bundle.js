#!/usr/bin/env node

import { build } from 'esbuild';
import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf-8'));

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'cjs',
  outfile: 'dist/shft-bundle.cjs',
  banner: {
    js: `// devshft v${pkg.version} — https://github.com/matthewdnye/devshft`,
  },
  define: {
    'SHFT_VERSION': JSON.stringify(pkg.version),
    'SHFT_NAME': JSON.stringify(pkg.name),
  },
  external: [],
  minify: false,
  sourcemap: false,
});

fs.chmodSync('dist/shft-bundle.cjs', 0o755);

const stats = fs.statSync('dist/shft-bundle.cjs');
console.log(`Bundled: dist/shft-bundle.cjs (${(stats.size / 1024).toFixed(1)} KB)`);
