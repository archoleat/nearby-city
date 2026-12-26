import js from '@eslint/js';
import importSortPlugin from 'eslint-plugin-simple-import-sort';
import ts from 'typescript-eslint';

export default [
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['src/**/*.ts', 'specs/**/*.ts', 'rollup.config.ts'],
    plugins: {
      'simple-import-sort': importSortPlugin,
    },
    rules: {
      curly: 'error',
      'prefer-template': 'error',
      'simple-import-sort/exports': 'error',
      'simple-import-sort/imports': 'error',
    },
  },
];
