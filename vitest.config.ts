import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['app/javascript/**/*.{test,spec}.{ts,tsx}'],
    environment: 'happy-dom',
    setupFiles: ['app/javascript/test/setupTests.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage',
      include: ['app/javascript/**/*.{ts,tsx}'],
      exclude: [
        'app/javascript/test/**',
        'app/javascript/application.ts',
        'app/javascript/components/index.tsx',
        'app/javascript/types/**',
        'app/assets/builds/**',
        '**/*.config.*',
      ],
    },
  },
});
