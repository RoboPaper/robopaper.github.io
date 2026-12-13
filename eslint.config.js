import tseslint from 'typescript-eslint';
export default [
  { ignores: ['dist/**', 'public/pdf/**', 'node_modules/**', 'coverage/**', '**/node_modules/**', 'test-results*/**', 'playwright-report/**'] },
  ...tseslint.configs.recommended,
];
