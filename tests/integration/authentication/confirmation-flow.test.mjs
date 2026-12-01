import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';
function load(file) {
  if (!path.extname(file)) file += '.ts';
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, {})(
    (n) => load(path.resolve(path.dirname(file), n)),
    module,
    module.exports,
  );
  return module.exports;
}
const { createSessionCoordinator } = load(
  path.resolve(
    'src/features/authentication/application/session-coordinator.ts',
  ),
);
const identity = {
  userId: '11111111-1111-4111-8111-111111111111',
  email: 'fixture@example.invalid',
  emailConfirmed: true,
  isAnonymous: false,
  suggestedDisplayName: 'Nombre registrado',
  suggestedPhone: '999111222',
};
function fixture() {
  const seen = [],
    calls = { restore: 0, ensure: [] };
  let emit;
  const control = {
    restore: async () => ({ kind: 'confirmation-required' }),
    profile: null,
  };
  const app = createSessionCoordinator({
    auth: {
      subscribe: (listener) => {
        emit = listener;
        return () => {};
      },
      register: async () => ({ kind: 'confirmation-required' }),
      completeCallback: async () => ({ kind: 'authenticated', identity }),
      restoreAndVerify: async () => {
        calls.restore++;
        return control.restore();
      },
      invalidateSession() {},
    },
    profiles: {
      getOwnProfile: async () => control.profile,
      ensureOwnProfile: async (details) => {
        calls.ensure.push(details);
        control.profile = { ...details, userId: identity.userId };
        return control.profile;
      },
    },
  });
  app.subscribe(() => seen.push(app.getSnapshot().kind));
  return { app, seen, calls, control, emit: (e) => emit(e) };
}
const registration = {
  displayName: 'Nombre registrado',
  phone: '999111222',
  email: identity.email,
  password: 'test-only-strong-password',
};
test('focus revalidation keeps the pending confirmation snapshot stable and retains signup details', async () => {
  const f = fixture();
  await f.app.register(registration);
  const pending = f.app.getSnapshot();
  f.seen.length = 0;
  await Promise.all([f.app.restoreAndVerify(), f.app.restoreAndVerify()]);
  assert.equal(f.calls.restore, 1);
  assert.equal(f.app.getSnapshot(), pending);
  assert.deepEqual(f.seen, []);
  await f.app.completeCallback({ code: 'local-code', purpose: 'confirmation' });
  assert.equal(f.app.getSnapshot().kind, 'ready');
  assert.equal(f.app.getSnapshot().profile.phone, registration.phone);
  assert.equal(f.calls.ensure.length, 1);
  f.app.dispose();
});
test('callback after reload and login fallback recover verified display details without a second form', async () => {
  const f = fixture();
  await f.app.completeCallback({ code: 'fresh-code', purpose: 'confirmation' });
  assert.equal(f.app.getSnapshot().kind, 'ready');
  assert.equal(f.app.getSnapshot().profile.phone, identity.suggestedPhone);
  assert.equal(f.calls.ensure.length, 1);
  f.control.restore = async () => ({ kind: 'authenticated', identity });
  await f.app.restoreAndVerify();
  assert.equal(f.calls.ensure.length, 1);
  f.app.dispose();
});
test('pending confirmation never grants access and a real signout still invalidates it', async () => {
  const f = fixture();
  await f.app.register(registration);
  await f.app.restoreAndVerify();
  assert.notEqual(f.app.getSnapshot().kind, 'ready');
  f.emit({ kind: 'signed-out' });
  assert.equal(f.app.getSnapshot().kind, 'signed-out');
  f.app.dispose();
});

test('pagehide/focus keeps pending public content but rejects stale work, and explicit loss is not hidden', async () => {
  const f = fixture();
  await f.app.register(registration);
  const before = f.app.getSnapshot();
  f.app.invalidateSession('lifecycle');
  assert.equal(f.app.getSnapshot(), before);
  await f.app.restoreAndVerify();
  assert.equal(f.app.getSnapshot(), before);
  f.control.restore = async () => ({ kind: 'signed-out' });
  await f.app.restoreAndVerify();
  assert.equal(f.app.getSnapshot().kind, 'signed-out');
  f.app.dispose();
});

test('network failure during pending verification is visible without switching to a private/resolving screen', async () => {
  const f = fixture();
  await f.app.register(registration);
  f.seen.length = 0;
  f.control.restore = async () => {
    throw Object.assign(new Error('network-unavailable'), {
      code: 'network-unavailable',
    });
  };
  await f.app.restoreAndVerify();
  assert.equal(f.app.getSnapshot().kind, 'confirmation-required');
  assert(!f.seen.includes('resolving'));
  assert(f.app.getSnapshot().error);
  f.app.dispose();
});
