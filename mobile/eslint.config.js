const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  // TypeScript already checks names on namespace imports, and the rule misreads enums in .d.ts files.
  { rules: { 'import/namespace': 'off' } },
  { ignores: ['dist/*', '.expo/*'] },
]);
