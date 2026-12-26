import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import importPlugin from 'eslint-plugin-import';
import importSortPlugin from 'eslint-plugin-simple-import-sort';
import ts from 'typescript-eslint';
import prettierConfig from 'eslint-config-prettier';
import unicornPlugin from 'eslint-plugin-unicorn';

export default defineConfig([
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['src/**/*.ts', 'specs/**/*.ts', 'rollup.config.ts'],
    languageOptions: {
      parser: ts.parser,
      globals: {
        ...globals.node,
        ...globals.es2015,
      },
      parserOptions: {
        ecmaVersion: 'latest',
      },
      sourceType: 'module',
    },
    settings: {
      'import/resolver': {
        typescript: {
          project: 'tsconfig.json',
        },
      },
    },
    plugins: {
      'simple-import-sort': importSortPlugin,
      import: importPlugin,
      unicorn: unicornPlugin,
    },
    rules: {
      curly: 'error',
      'prefer-template': 'error',
      'import/exports-last': 'error',
      'import/extensions': ['error', { json: 'always', ts: 'always' }],
      'import/group-exports': 'error',
      'import/no-commonjs': 'error',
      'import/no-default-export': 'off',
      'import/no-namespace': 'error',
      'import/no-unassigned-import': 'error',
      'import/prefer-default-export': 'off',
      'simple-import-sort/exports': 'warn',
      'simple-import-sort/imports': 'warn',
      'unicorn/no-unused-properties': 'warn',
    },
  },
  prettierConfig,
]);
