module.exports = {
  parser: '@typescript-eslint/parser',
  parserOptions: { sourceType: 'module' },
  extends: ['eslint:recommended'],
  env: { node: true, es2022: true, jest: true },
  ignorePatterns: ['dist', 'node_modules', '.eslintrc.js'],
  rules: {
    'no-unused-vars': 'off',
  },
};
