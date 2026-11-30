import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { preparePagesRelease } from '../../../scripts/prepare-pages-release.mjs';
import { productionBuildEnvironment } from '../../../scripts/export-web-production.mjs';

const sha = 'a'.repeat(40);
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'barbexa-pages-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '_expo/static/js/web'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'index.html'),
    '<html><head></head><body></body></html>',
  );
  fs.writeFileSync(
    path.join(root, '_expo/static/js/web', `entry-${'b'.repeat(32)}.js`),
    'console.log("public")',
  );
  return root;
}
test('release has SHA provenance, SPA fallback, revalidable HTML and immutable hashed JS', (t) => {
  const root = fixture(t);
  const expoImage = path.join(
    root,
    'assets/node_modules/expo-router/assets',
    `arrow_down.${'c'.repeat(32)}.png`,
  );
  fs.mkdirSync(path.dirname(expoImage), { recursive: true });
  fs.writeFileSync(expoImage, 'synthetic public icon');
  fs.writeFileSync(
    expoImage.replace('.png', '@2x.png'),
    'synthetic high-density icon',
  );
  const manifest = preparePagesRelease(root, sha);
  assert.equal(manifest.sha, sha);
  assert.equal(manifest.immutableAssets, 1);
  assert.match(
    fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
    new RegExp(`name="barbexa-release" content="${sha}"`),
  );
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(root, 'build-info.json'), 'utf8')).sha,
    sha,
  );
  assert.equal(fs.existsSync(path.join(root, '404.html')), false);
  const headers = fs.readFileSync(path.join(root, '_headers'), 'utf8');
  assert.match(headers, /\/\*\n[\s\S]*?Cache-Control: no-cache/);
  assert.match(
    headers,
    /\/_expo\/static\/\*\n\s+! Cache-Control\n\s+Cache-Control: public, max-age=31536000, immutable/,
  );
  assert.match(
    headers,
    /\/auth\/\*\n\s+! Cache-Control\n\s+Cache-Control: no-store/,
  );
  const redirects = fs.readFileSync(path.join(root, '_redirects'), 'utf8');
  assert.match(
    redirects,
    /https:\/\/www\.barbexastyle\.online\/\* https:\/\/barbexastyle\.online\/:splat 301/,
  );
  assert.match(
    redirects,
    /https:\/\/barbexa\.pages\.dev\/\* https:\/\/barbexastyle\.online\/:splat 301/,
  );
});
test('reject unsafe release IDs, plaintext credentials, server code and nonversioned immutable assets', (t) => {
  for (const [name, content] of [
    ['.env', 'private'],
    ['session.json', 'private'],
    ['app.js.map', '{}'],
    ['_worker.js', 'export default {}'],
    ['404.html', 'wrong SPA fallback'],
    ['_expo/static/js/web/entry.js', 'unversioned'],
    ['secret.js', `const key="${'sb_secret_' + 'x'.repeat(30)}"`],
    ['secret.js', `const key="${'sbp_' + 'x'.repeat(30)}"`],
  ]) {
    const root = fixture(t);
    fs.writeFileSync(path.join(root, name), content);
    assert.throws(() => preparePagesRelease(root, sha), /PUBLIC_RELEASE_/);
  }
  assert.throws(
    () => preparePagesRelease(fixture(t), 'main; echo invalid'),
    /PUBLIC_RELEASE_SHA_INVALID/,
  );
});
test('build process receives approved public configuration, never deployment or maintenance secrets', () => {
  const config = JSON.parse(
    fs.readFileSync('config/production/public.example.json', 'utf8'),
  );
  const env = productionBuildEnvironment(
    {
      PATH: 'tools',
      EXPO_PUBLIC_LOCAL_KEY: 'local',
      SUPABASE_SERVICE_ROLE_KEY: 'private',
      BARBEXA_IMAGE_MAINTENANCE_SECRET: 'private',
      CLOUDFLARE_API_TOKEN: 'private',
      GH_TOKEN: 'private',
    },
    config,
  );
  assert.equal(env.PATH, 'tools');
  assert.equal(env.APP_VARIANT, 'production');
  assert.equal(env.EXPO_NO_DOTENV, '1');
  assert.equal(env.EXPO_PUBLIC_WEB_ORIGIN, 'https://barbexastyle.online');
  for (const key of [
    'EXPO_PUBLIC_LOCAL_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'BARBEXA_IMAGE_MAINTENANCE_SECRET',
    'CLOUDFLARE_API_TOKEN',
    'GH_TOKEN',
  ])
    assert.equal(env[key], undefined);
});
test('CD is downstream of CI, push main only, with isolated build and environment secrets', () => {
  const workflow = fs.readFileSync('.github/workflows/quality.yml', 'utf8');
  const release = workflow.slice(workflow.indexOf('  web-production:'));
  assert.match(release, /needs: quality/);
  assert.match(release, /github\.event_name == 'push'/);
  assert.match(release, /github\.ref == 'refs\/heads\/main'/);
  assert.match(release, /environment:\n\s+name: pages-production/);
  assert.match(
    release,
    /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_PAGES_API_TOKEN \}\}/,
  );
  assert.doesNotMatch(
    release,
    /SUPABASE_SERVICE_ROLE|MAINTENANCE_JWT|MAINTENANCE_SECRET|pull_request_target|workflow_run/,
  );
  assert.doesNotMatch(
    release.slice(0, release.indexOf('  deploy-pages:')),
    /secrets\./,
  );
  for (const use of workflow.matchAll(/uses:\s+[^\s@]+@([^\s]+)/g))
    assert.match(use[1], /^[a-f0-9]{40}$/);
});
