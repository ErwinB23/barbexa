import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('image selection and file dependencies match the existing Expo SDK', () => {
  const app = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const sdk = JSON.parse(
    fs.readFileSync('node_modules/expo/bundledNativeModules.json', 'utf8'),
  );
  assert.equal(app.dependencies.expo, '58.0.25');
  for (const name of ['expo-document-picker', 'expo-file-system']) {
    const installed = JSON.parse(
      fs.readFileSync(`node_modules/${name}/package.json`, 'utf8'),
    );
    assert.equal(installed.license, 'MIT');
    assert.equal(app.dependencies[name], sdk[name]);
  }
});

test('the current local-team profile remains Web-only and cannot target Cloud', () => {
  const source = fs.readFileSync(
    'src/composition/registration-environment.ts',
    'utf8',
  );
  const local = source.slice(
    source.indexOf("if (input.environment === 'local-team-authority')"),
    source.indexOf("if (input.environment === 'cloud-integration')"),
  );
  assert.match(local, /input\.platform !== 'web'/);
  assert.match(local, /127\.0\.0\.1:54421/);
});
