// Explicit read-only local contract. Never included automatically in CI.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const name = process.argv[2] ?? 'supabase_db_app-barberia-002-local';
assert.ok(
  name === 'supabase_db_app-barberia-002-local' ||
    name === 'barbexa-019-schema-rehearsal',
  'LOCAL_TARGET_REQUIRED',
);
const result = spawnSync(
  'docker',
  [
    'exec',
    '-i',
    name,
    'psql',
    '-X',
    '-U',
    'supabase_admin',
    '-d',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
  ],
  {
    input: fs.readFileSync(
      'tests/integration/image-assets/schema.local.sql',
      'utf8',
    ),
    encoding: 'utf8',
    windowsHide: true,
  },
);
if (result.status !== 0) {
  console.error(result.stderr);
  process.exitCode = 1;
} else
  console.log('019: contrato de esquema, RLS y buckets privados aprobado.');
