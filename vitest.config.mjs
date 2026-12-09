import { defineConfig } from 'vitest/config';
import { transformWithEsbuild } from 'vite';
import react from '@vitejs/plugin-react';

const jsxInJs = () => ({
  name: 'jsx-in-js',
  enforce: 'pre',
  async transform(code, id) {
    if (!id.includes('/app/javascript/') || !id.endsWith('.js')) return null;
    return transformWithEsbuild(code, id, { loader: 'jsx', jsx: 'automatic' });
  },
});

export default defineConfig({
  plugins: [jsxInJs(), react({ include: /app\/javascript\/.*\.[jt]sx?$/ })],
  esbuild: {
    loader: 'jsx',
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
  test: {
    include: ['app/javascript/**/*.{test,spec}.{js,jsx,ts,tsx}'],
    environment: 'happy-dom',
    setupFiles: ['app/javascript/test/setupTests.js'],
    transformMode: {
      web: [/\.[jt]sx?$/],
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage',
      include: ['app/javascript/**/*.{js,jsx,ts,tsx}'],
      exclude: [
        'app/javascript/test/**',
        'app/javascript/application.js',
        'app/javascript/components/index.js',
        'app/assets/builds/**',
        '**/*.config.*',
      ],
    },
  },
});
