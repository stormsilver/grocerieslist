import eslint from '@eslint/js';
import eslintReact from '@eslint-react/eslint-plugin';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import importX from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig([
  {
    ignores: [
      'app/assets/builds/**',
      'app/javascript/types/serializers/**',
      'coverage/**',
      'node_modules/**',
      'public/assets/**',
    ],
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
        Bun: 'readonly',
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
    files: ['**/*.{ts,tsx}'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      importX.flatConfigs.typescript,
      eslintReact.configs['recommended-type-checked'],
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    settings: {
      'import-x/resolver': {
        typescript: true,
      },
    },
    rules: {
      'import-x/prefer-default-export': 'off',
      'no-plusplus': 'off',
      'no-param-reassign': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['app/javascript/**/*.{test,spec}.{js,jsx,ts,tsx}'],
    languageOptions: {
      globals: {
        ...globals.vitest,
        vi: 'readonly',
      },
    },
  },
  eslintConfigPrettier,
]);
