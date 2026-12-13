import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
export default [
  { ignores: ['dist/**', 'out/**', '.npm-local/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ['src/**/*.ts'] })),
  {
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: { globals: { ...globals.node, ripple: 'readonly' } },
  },
  { rules: { 'no-control-regex': 'off', 'no-empty': ['error', { allowEmptyCatch: true }] } },
]
