import { resolve } from 'node:path';

import alias from '@rollup/plugin-alias';
import { defineConfig } from 'rollup';
import { dts } from 'rollup-plugin-dts';
import esbuild from 'rollup-plugin-esbuild';

import manifest from './package.json' with { type: 'json' };

const input = 'src/index.ts';
const external = [/^node:/, 'postgres'];
const entries = Object.entries(manifest.imports).map(([key, path]) => ({
  find: key.slice(0, -2),
  replacement: resolve(path.slice(0, -2)),
}));

export default defineConfig([
  {
    external,
    input,
    plugins: [alias({ entries }), esbuild({ target: 'node26' })],
    output: { file: 'dist/index.js', format: 'es' },
  },
  {
    external,
    input,
    plugins: [alias({ entries }), dts()],
    output: { file: 'dist/index.d.ts', format: 'es' },
  },
]);
