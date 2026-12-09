import eslint from '@eslint/js';
import eslintReact from '@eslint-react/eslint-plugin';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import importX from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import { defineConfig } from 'eslint/config';

export default defineConfig([
  {
    ignores: ['app/assets/builds/**', 'coverage/**', 'node_modules/**'],
  },
  {
    files: ['**/*.{js,jsx,mjs,cjs}'],
    extends: [
      eslint.configs.recommended,
      importX.flatConfigs.recommended,
      eslintReact.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      'import-x/prefer-default-export': 'off',
      'no-plusplus': 'off',
      'no-param-reassign': 'off',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['app/javascript/**/*.{test,spec}.{js,jsx}'],
    languageOptions: {
      globals: {
        ...globals.vitest,
        vi: 'readonly',
      },
    },
  },
  eslintConfigPrettier,
]);
