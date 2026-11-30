import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import worker, {
  runMaintenance,
} from '../../../workers/barbexa-maintenance/index.mjs';

const env = {
  BARBEXA_IMAGE_MAINTENANCE_JWT: ['header', 'payload', 'signature'].join('.'),
  BARBEXA_IMAGE_MAINTENANCE_SECRET: 'synthetic-test-only-'.padEnd(40, 'x'),
};

test('scheduled entrypoint performs the existing contract using runtime bindings', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    return response({ completed: 0, failed: 0 });
  });
  const logs = [];
  t.mock.method(console, 'log', (line) => logs.push(JSON.parse(line)));
  await worker.scheduled({ cron: '*/5 * * * *' }, env);
  assert.equal(requests, 1);
  assert.equal(logs[0].event, 'maintenance_ok');
});
function harness(fetch) {
  const logs = [];
  const timers = [];
  const cleared = [];
  return {
    logs,
    timers,
    cleared,
    runtime: {
      fetch,
      log: (value) => logs.push(JSON.parse(value)),
      setTimeout: (callback, ms) => {
        timers.push({ callback, ms });
        return 1;
      },
      clearTimeout: (id) => cleared.push(id),
      now: () => 0,
    },
  };
}
const response = (body = { completed: 2, failed: 0 }, status = 200) =>
  Response.json(body, { status });

test('only a five-minute scheduled handler; no public routes or plain credentials', () => {
  assert.deepEqual(Object.keys(worker), ['scheduled']);
  const config = JSON.parse(
    fs.readFileSync('workers/barbexa-maintenance/wrangler.json', 'utf8'),
  );
  assert.equal(config.name, 'barbexa-maintenance');
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.routes, []);
  assert.deepEqual(config.triggers.crons, ['*/5 * * * *']);
  assert.equal(config.vars, undefined);
  assert.equal(config.limits, undefined); // Free plan, no paid CPU override.
});
test('fixed HTTPS POST, exact contract, redirect rejection, one request and bounded timeout', async () => {
  let requests = 0;
  const h = harness(async (url, init) => {
    requests++;
    assert.equal(
      url,
      'https://vuoncrtkkkquvddunrxx.supabase.co/functions/v1/image-command',
    );
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'manual');
    assert.equal(init.body, '{"action":"cleanup"}');
    assert.equal(
      init.headers.Authorization,
      `Bearer ${env.BARBEXA_IMAGE_MAINTENANCE_JWT}`,
    );
    assert.equal(init.headers.apikey, env.BARBEXA_IMAGE_MAINTENANCE_JWT);
    assert.equal(init.headers['X-Image-Maintenance'], 'scheduled-cleanup');
    assert.equal(
      init.headers['X-Image-Maintenance-Secret'],
      env.BARBEXA_IMAGE_MAINTENANCE_SECRET,
    );
    assert.equal(init.headers.Origin, undefined);
    return response();
  });
  assert.deepEqual(await runMaintenance(env, h.runtime), {
    completed: 2,
    failed: 0,
  });
  assert.equal(requests, 1);
  assert.equal(h.timers[0].ms, 100_000);
  assert.deepEqual(h.cleared, [1]);
  assert.equal(h.logs[0].event, 'maintenance_ok');
  assert.ok(
    !JSON.stringify(h.logs).includes(env.BARBEXA_IMAGE_MAINTENANCE_SECRET),
  );
});
test('missing or malformed secrets fail closed without network access', async () => {
  for (const invalid of [
    {},
    { ...env, BARBEXA_IMAGE_MAINTENANCE_JWT: 'sb_secret_fake' },
    { ...env, BARBEXA_IMAGE_MAINTENANCE_SECRET: 'short' },
    { ...env, BARBEXA_IMAGE_MAINTENANCE_SECRET: `${'x'.repeat(40)}\n` },
  ]) {
    const h = harness(() => assert.fail('must not send'));
    await assert.rejects(
      runMaintenance(invalid, h.runtime),
      /MAINTENANCE_CONFIGURATION_INVALID/,
    );
  }
});
test('HTTP rejection never logs its body, credentials or retries', async () => {
  let requests = 0;
  const h = harness(async () => {
    requests++;
    return new Response(env.BARBEXA_IMAGE_MAINTENANCE_SECRET, { status: 401 });
  });
  await assert.rejects(
    runMaintenance(env, h.runtime),
    /MAINTENANCE_HTTP_REJECTED/,
  );
  assert.equal(requests, 1);
  assert.equal(h.logs[0].http_status, 401);
  assert.ok(
    !JSON.stringify(h.logs).includes(env.BARBEXA_IMAGE_MAINTENANCE_SECRET),
  );
});

test('all redirect responses fail without following Location or forwarding credentials', async () => {
  for (const status of [301, 302, 303, 307, 308]) {
    let requests = 0;
    const h = harness(async (_url, init) => {
      requests++;
      assert.equal(init.redirect, 'manual');
      return new Response('sensitive response not retained', {
        status,
        headers: { Location: 'https://untrusted.invalid/' },
      });
    });
    await assert.rejects(
      runMaintenance(env, h.runtime),
      /MAINTENANCE_HTTP_REJECTED/,
    );
    assert.equal(requests, 1);
    assert.equal(h.logs[0].http_status, status);
    assert.ok(!JSON.stringify(h.logs).includes('sensitive response'));
  }
});
test('transport errors are sanitized and never retried', async () => {
  let requests = 0;
  const h = harness(async () => {
    requests++;
    throw Error(env.BARBEXA_IMAGE_MAINTENANCE_JWT);
  });
  await assert.rejects(
    runMaintenance(env, h.runtime),
    /^Error: MAINTENANCE_TRANSPORT_FAILED$/,
  );
  assert.equal(requests, 1);
  assert.deepEqual(h.logs[0], {
    event: 'maintenance_failed',
    code: 'MAINTENANCE_TRANSPORT_FAILED',
    elapsed_ms: 0,
  });
});
test('timeout aborts the network request and preserves sanitized failure', async () => {
  const h = harness(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () =>
          reject(Error('private error')),
        );
        queueMicrotask(() => h.timers[0].callback());
      }),
  );
  await assert.rejects(runMaintenance(env, h.runtime), /MAINTENANCE_TIMEOUT/);
  assert.deepEqual(h.cleared, [1]);
});
test('invalid, oversized or partially failed responses cannot become success', async () => {
  for (const result of [
    response({ completed: 1, failed: 1 }),
    response({ completed: 21, failed: 0 }),
    response({ completed: -1, failed: 0 }),
    response({ completed: 1.5, failed: 0 }),
    response({ completed: 1 }),
    new Response('x'.repeat(1025)),
    new Response('{', { headers: { 'Content-Type': 'application/json' } }),
  ]) {
    const h = harness(async () => result);
    await assert.rejects(
      runMaintenance(env, h.runtime),
      /MAINTENANCE_(RESPONSE_INVALID|CLEANUP_FAILED)/,
    );
    assert.equal(h.logs[0].event, 'maintenance_failed');
    assert.deepEqual(h.cleared, [1]);
  }
});
test('zero work is valid; unexpected scheduled events do not send requests', async () => {
  const h = harness(async () => response({ completed: 0, failed: 0 }));
  assert.deepEqual(await runMaintenance(env, h.runtime), {
    completed: 0,
    failed: 0,
  });
  await assert.rejects(
    worker.scheduled({ cron: '* * * * *' }, env),
    /MAINTENANCE_SCHEDULE_INVALID/,
  );
});
