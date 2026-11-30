// Compile only. This script has no deployment, database or DNS operation.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { preparePagesRelease } from './prepare-pages-release.mjs';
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
export function productionBuildEnvironment(source, config) {
  const env = { ...source };
  for (const name of Object.keys(env))
    if (
      /^(EXPO_PUBLIC_|SUPABASE_|PG|GOOGLE_|SMTP_|RESEND_|EAS_|BARBERIA_|BARBEXA_|CLOUDFLARE_)/.test(
        name,
      ) ||
      /(SECRET|TOKEN|PASSWORD|API_KEY)/i.test(name)
    )
      delete env[name];
  return Object.assign(env, config, {
    CI: '1',
    EXPO_NO_DOTENV: '1',
    EXPO_NO_TELEMETRY: '1',
    APP_VARIANT: 'production',
  });
}
function main() {
  if (
    process.argv.length !== 3 &&
    !(process.argv.length === 5 && process.argv[3] === '--output-dir')
  )
    throw Error(
      'Uso: node scripts/export-web-production.mjs <config-publica.json> [--output-dir .artifacts/pages-production]',
    );
  const config = validateProductionConfig(
    JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8')),
  );
  const output = process.argv[4]
    ? path.resolve(process.argv[4])
    : path.join(root, '.artifacts', '026-production', 'web-' + randomUUID());
  if (
    !output.startsWith(path.join(root, '.artifacts') + path.sep) ||
    fs.existsSync(output)
  )
    throw Error('PUBLIC_RELEASE_OUTPUT_MUST_BE_NEW_AND_INSIDE_ARTIFACTS');
  const env = productionBuildEnvironment(process.env, config);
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
  const sha =
    process.env.GITHUB_SHA ??
    execFileSync('git', ['-c', 'core.commitGraph=false', 'rev-parse', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    }).trim();
  preparePagesRelease(output, sha);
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
