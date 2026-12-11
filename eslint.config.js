import tseslint from 'typescript-eslint';
export default [
  { ignores: ['dist/**', 'public/pdf/**', 'node_modules/**', 'coverage/**', '**/node_modules/**', 'apps/new-web/public/research-data/**'] },
  ...tseslint.configs.recommended,
];
