import js from '@eslint/js'
import { FlatCompat } from '@eslint/eslintrc'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repositoryDirectory = path.dirname(fileURLToPath(import.meta.url))
const compat = new FlatCompat({
  baseDirectory: path.join(repositoryDirectory, 'Frontend'),
  recommendedConfig: js.configs.recommended,
})

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      'Frontend/public/**',
    ],
  },
  ...compat.config({
    env: { browser: true, es2022: true, node: true },
    extends: [
      'eslint:recommended',
      'plugin:react/recommended',
      'plugin:react/jsx-runtime',
      'plugin:react-hooks/recommended',
      'prettier',
    ],
    settings: { react: { version: 'detect' } },
    parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: {
      'react/prop-types': 'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  }),
]
