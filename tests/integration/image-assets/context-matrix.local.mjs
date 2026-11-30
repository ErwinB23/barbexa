// Explicit isolated SQL operator. Cannot target the habitual or Cloud database.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
assert.equal(process.argv[2], '--execute=isolated-restore-019');
const target = 'barbexa-019-schema-readback';
const scenario = process.argv[3] ?? 'context-matrix';
assert.ok(
  ['context-matrix', 'web-safety'].includes(scenario),
  'KNOWN_SCENARIO_REQUIRED',
);
const inspection = spawnSync(
  'docker',
  [
    'inspect',
    '--format',
    '{{json .HostConfig.NetworkMode}} {{json .HostConfig.PortBindings}} {{range .Mounts}}{{.Name}}{{end}}',
    target,
  ],
  { encoding: 'utf8', windowsHide: true },
);
assert.equal(inspection.status, 0, 'ISOLATED_RESTORE_REQUIRED');
assert.match(
  inspection.stdout,
  /^"none" (?:null|\{\}) barbexa-019-schema-rehearsal\s*$/,
);
const directory = path.resolve(
  '.artifacts/019-images/' + scenario,
  randomUUID(),
);
fs.mkdirSync(directory, { recursive: true });
const result = spawnSync(
  'docker',
  [
    'exec',
    '-i',
    target,
    'psql',
    '-X',
    '-h',
    '/tmp',
    '-U',
    'supabase_admin',
    '-d',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
  ],
  {
    input: fs.readFileSync(
      'tests/integration/image-assets/' + scenario + '.local.sql',
      'utf8',
    ),
    encoding: 'utf8',
    windowsHide: true,
  },
);
fs.writeFileSync(
  path.join(directory, 'sql.log'),
  result.stdout + result.stderr,
);
fs.writeFileSync(
  path.join(directory, 'result.json'),
  JSON.stringify(
    {
      target,
      scenario,
      network: 'none',
      rollback: result.status === 0 && result.stdout.includes('ROLLBACK'),
      exitCode: result.status,
      database: 'isolated restore; habitual unchanged',
    },
    null,
    2,
  ),
);
assert.equal(
  result.status,
  0,
  'ISOLATED_CONTEXT_MATRIX_FAILED: see ' + directory,
);
assert.match(result.stdout, /ROLLBACK/);
console.log('019: ' + scenario + ' aprobado, con rollback. ' + directory);
