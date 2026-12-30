import { defineConfig } from 'rollup';
import { dts } from 'rollup-plugin-dts';
import esbuild from 'rollup-plugin-esbuild';

const input = 'src/index.ts';

export default defineConfig([
  {
    input,
    output: { file: 'dist/index.js', format: 'es' },
    plugins: [esbuild({ target: 'node26' })],
  },
  {
    input,
    output: { file: 'dist/index.d.ts', format: 'es' },
    plugins: [dts()],
  },
]);
