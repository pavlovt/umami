import { fileURLToPath } from 'node:url';
import reRunes from '@re-runes/react/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: fileURLToPath(new URL('../../', import.meta.url)),
  plugins: [reRunes()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../../src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['migration/attacks/b6/repros/partition2__*.test.tsx'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
