import reRunes from '@re-runes/react/esbuild';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm'],
  outDir: 'dist',
  // tsup sets `baseUrl` itself for the declarations, which TypeScript 6 refuses without this.
  dts: { compilerOptions: { ignoreDeprecations: '6.0' } },
  splitting: false,
  sourcemap: false,
  clean: false,
  external: ['react', 'react-dom', 'react/jsx-runtime', '@swc/helpers'],
  // The rune files are compiled here, as `withReRunes` does in the app: uncompiled, a rune throws.
  esbuildPlugins: [reRunes()],
  esbuildOptions(options) {
    options.jsx = 'automatic';
    // esbuild drops the directives of the bundled files; what is exported here runs on the client.
    options.banner = { js: "'use client';" };
  },
});
