// Compile only. This script has no deployment, database or DNS operation.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const keys = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'EXPO_PUBLIC_WEB_ORIGIN',
  'EXPO_PUBLIC_CLOUD_BACKEND_REVISION',
  'EXPO_PUBLIC_CLOUD_ASSETS_REVISION',
];
export function validateProductionConfig(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== keys.length ||
    keys.some((k) => typeof input[k] !== 'string') ||
    Object.keys(input).some((k) => !keys.includes(k)) ||
    input.EXPO_PUBLIC_SUPABASE_URL !==
      'https://vuoncrtkkkquvddunrxx.supabase.co' ||
    input.EXPO_PUBLIC_WEB_ORIGIN !== 'https://barbexastyle.online' ||
    input.EXPO_PUBLIC_CLOUD_BACKEND_REVISION !== '20261115230134' ||
    input.EXPO_PUBLIC_CLOUD_ASSETS_REVISION !== '20261130014942' ||
    !/^sb_publishable_[A-Za-z0-9_-]{16,200}$/.test(
      input.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    )
  )
    throw Error('PRODUCTION_PUBLIC_CONFIGURATION_INVALID');
  return Object.fromEntries(keys.map((k) => [k, input[k]]));
}
function main() {
  if (process.argv.length !== 3)
    throw Error(
      'Uso: node scripts/export-web-production.mjs <config-publica.json>',
    );
  const config = validateProductionConfig(
    JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8')),
  );
  const output = path.join(
    root,
    '.artifacts',
    '026-production',
    'web-' + randomUUID(),
  );
  const env = { ...process.env };
  for (const name of Object.keys(env))
    if (
      /^(EXPO_PUBLIC_|SUPABASE_|PG|GOOGLE_|SMTP_|RESEND_|EAS_|BARBERIA_|BARBEXA_|CLOUDFLARE_)/.test(
        name,
      ) ||
      /(SECRET|TOKEN|PASSWORD|API_KEY)/i.test(name)
    )
      delete env[name];
  Object.assign(env, config, {
    CI: '1',
    EXPO_NO_DOTENV: '1',
    EXPO_NO_TELEMETRY: '1',
    APP_VARIANT: 'production',
  });
  const result = spawnSync(
    process.execPath,
    [
      path.join(root, 'node_modules/expo/bin/cli'),
      'export',
      '--platform',
      'web',
      '--output-dir',
      output,
      '--max-workers',
      '2',
    ],
    { cwd: root, env, stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    return;
  }
  for (const [source, name] of [
    ['pages-headers', '_headers'],
    ['pages-redirects', '_redirects'],
  ])
    fs.copyFileSync(
      path.join(root, 'config/production', source),
      path.join(output, name),
    );
  fs.writeFileSync(
    path.join(output, '..', path.basename(output) + '-candidate.json'),
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        output: path.relative(root, output),
        target: config.EXPO_PUBLIC_SUPABASE_URL,
        origin: config.EXPO_PUBLIC_WEB_ORIGIN,
        configurationSha256: createHash('sha256')
          .update(JSON.stringify(config))
          .digest('hex'),
        publicationApproved: false,
        requires:
          'P007–P009: backup, rehearsal, remote authorization and deployment verification',
      },
      null,
      2,
    ) + '\n',
  );
  console.log('Candidato Web compilado; no publicado: ' + output);
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
