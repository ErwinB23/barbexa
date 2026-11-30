import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { validateProductionConfig } from '../../../scripts/export-web-production.mjs';
const input = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://vuoncrtkkkquvddunrxx.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    'sb_publishable_synthetic_build_fixture',
  EXPO_PUBLIC_WEB_ORIGIN: 'https://barbexastyle.online',
  EXPO_PUBLIC_CLOUD_BACKEND_REVISION: '20261115230134',
  EXPO_PUBLIC_CLOUD_ASSETS_REVISION: '20261130014942',
};
test('release build accepts only explicit public configuration and verified capability versions', () => {
  assert.equal(
    validateProductionConfig(input).EXPO_PUBLIC_WEB_ORIGIN,
    input.EXPO_PUBLIC_WEB_ORIGIN,
  );
  for (const patch of [
    { SUPABASE_SERVICE_ROLE_KEY: 'private' },
    { EXPO_PUBLIC_UNKNOWN: 'x' },
    { EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54421' },
    { EXPO_PUBLIC_WEB_ORIGIN: 'https://evil.invalid' },
    { EXPO_PUBLIC_CLOUD_ASSETS_REVISION: 'not-verified' },
    {
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        'REPLACE_WITH_PROJECT_PUBLISHABLE_KEY',
    },
    { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_private' },
  ])
    assert.throws(() => validateProductionConfig({ ...input, ...patch }));
});
test('superseded Supabase scheduler cannot activate extensions or enqueue secrets', () => {
  const sql = fs.readFileSync(
    'supabase/operations/026-image-cleanup.sql',
    'utf8',
  );
  assert.match(sql, /MAINTENANCE_MOVED_TO_CLOUDFLARE_WORKERS/);
  assert.match(sql, /raise exception/i);
  assert.doesNotMatch(
    sql,
    /create extension|cron\.schedule|net\.http_post|vault\.decrypted_secrets/i,
  );
  assert.doesNotMatch(sql, /\bsbp_|\bsb_secret_|\beyJ[A-Za-z0-9_-]{20,}/);
});
