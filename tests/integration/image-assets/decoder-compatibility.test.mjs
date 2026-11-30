// Explicit compatibility gate: run after preparing the authorized local probe.
// This is separate from normal product regression and never starts Docker or a DB.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../..',
);
const directory = path.join(root, '.artifacts/019-images/decoder');
const report = JSON.parse(
  fs.readFileSync(path.join(directory, 'compatibility-result.json'), 'utf8'),
);
const workerReport = JSON.parse(
  fs.readFileSync(
    path.join(directory, 'worker-compatibility-result.json'),
    'utf8',
  ),
);

test('the downloaded decoder matches the pinned official package integrity', () => {
  const actual =
    'sha512-' +
    createHash('sha512')
      .update(
        fs.readFileSync(
          path.join(directory, 'imagemagick-magick-wasm-0.0.46.tgz'),
        ),
      )
      .digest('base64');
  assert.equal(actual, report.package.integrity);
  assert.equal(report.package.version, '0.0.46');
  assert.equal(report.package.license, 'Apache-2.0');
});

test('Deno processes the synthetic PNG without npm, remote imports or pixel loss', () => {
  const env = { ...process.env, DENO_NO_UPDATE_CHECK: '1' };
  delete env.SSLKEYLOGFILE;
  const result = spawnSync(
    'deno',
    [
      'run',
      '--no-config',
      '--no-npm',
      '--no-remote',
      '--no-prompt',
      '--allow-read=' + directory,
      path.join(directory, 'probe.mjs'),
      'synthetic-256.png',
    ],
    { cwd: root, env, encoding: 'utf8', timeout: 15000, windowsHide: true },
  );
  assert.equal(result.status, 0, result.stderr);
  const output = result.stdout
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line))
    .find((item) => item.result);
  assert.equal(output.result.pixelsEqual, true);
  assert.equal(output.result.width, 256);
  assert.equal(output.result.height, 256);
});

test('the Edge maximum-pixel fixture preserves the decoded pixel matrix', () => {
  assert.equal(report.testFixture.pixels, 4_194_304);
  assert.equal(report.edge.pixelsEqual, true);
  assert.equal(report.edge.oomKilled, false);
});

test('native user-worker memory and CPU satisfy the unchanged component budgets', () => {
  assert.equal(workerReport.workerMemoryLimitMiB, 256);
  assert.equal(workerReport.workerCpuLimitMs, 2000);
  assert.ok(workerReport.cases.length >= 8);
  for (const item of workerReport.cases) {
    assert.equal(item.memoryExceeded, false, item.name);
    assert.equal(item.shutdownReason, 'EarlyDrop', item.name);
    assert.ok(item.cpuTimeMs < 2000, item.name);
    assert.ok(
      item.conservativeObservedWithMallocBytes < 256 * 1024 * 1024,
      item.name,
    );
  }
});

test('canonical PNG preserves the pixels of readable synthetic QR inputs', () => {
  for (const fixture of workerReport.qrLegibility) {
    const name = fixture.file.endsWith('.jpg')
      ? 'jpeg'
      : fixture.file.endsWith('.webp')
        ? 'webp'
        : 'png';
    const result = workerReport.cases.find((item) => item.name === name);
    assert.equal(result.result.pixelSha256, fixture.pixelSha256);
    assert.equal(fixture.text, 'BARBEXA-SYNTHETIC-QR-019-NOT-A-PAYMENT');
  }
});

test('the earlier container observation remains preserved as a distinct measurement', () => {
  assert.equal(report.edge.observedContainerMemoryMiB, 261.9);
  assert.equal(report.edge.includesRuntimeOverhead, true);
  assert.equal(workerReport.peakIsObservedNotContinuous, true);
});
