import { resolve } from 'node:path';

import alias from '@rollup/plugin-alias';
import { defineConfig } from 'rollup';
import { dts } from 'rollup-plugin-dts';
import esbuild from 'rollup-plugin-esbuild';

const sourceFolder = 'src';
const fileFormat = 'es';
const fileName = 'index';
const declarationFile = `${fileName}.d.ts`;
const entryFile = `${fileName}.ts`;
const outputFile = `${fileName}.js`;

const aliasPlugin = alias({
  entries: [
    { find: '#types', replacement: resolve(sourceFolder, 'data/types') },
    { find: '#utils', replacement: resolve(sourceFolder, 'utils') },
  ],
});

export default defineConfig([
  {
    plugins: [aliasPlugin, esbuild({ minify: true })],
    input: `${sourceFolder}/${entryFile}`,
    output: {
      file: outputFile,
      format: fileFormat,
    },
  },
  {
    plugins: [aliasPlugin, dts()],
    input: `${sourceFolder}/${entryFile}`,
    output: {
      file: declarationFile,
      format: fileFormat,
    },
  },
]);
