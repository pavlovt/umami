import reRunes from '@re-runes/react/eslint';
import tsParser from '@typescript-eslint/parser';

// The repository lints with Biome. ESLint is here only for the rules of re-runes, which read the
// rune files and the components and hooks that use them.
export default [
  {
    ignores: ['src/generated/**', 'src/**/*.test.{ts,tsx}', 'src/test/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: {
      // The `eslint-disable` comments in the code name rules of plugins that are not loaded here.
      reportUnusedDisableDirectives: 'off',
    },
  },
  { ...reRunes.configs.recommended, files: ['src/**/*.{ts,tsx}'] },
];
