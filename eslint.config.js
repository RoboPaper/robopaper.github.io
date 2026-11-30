import tseslint from 'typescript-eslint';
export default [
  { ignores: ['dist/**', 'public/pdf/**', 'node_modules/**', 'coverage/**'] },
  ...tseslint.configs.recommended,
];
