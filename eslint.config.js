const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores([
    '.agents/**',
    '.specify/**',
    'docs/**',
    'specs/**',
    'node_modules/**',
    '.expo/**',
    '.test-build/**',
    '.artifacts/**',
    'dist/**',
    'build/**',
    'coverage/**',
    'workers/**/.wrangler/**',
    'workers/**/.artifacts/**',
    'supabase/functions/_shared/image-assets/infrastructure/vendor/**',
  ]),
  expoConfig,
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.mjs'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
  },
  {
    files: ['supabase/functions/**/*.ts', 'tests/server/**/*.ts'],
    languageOptions: { globals: { Deno: 'readonly' } },
  },
]);
