import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSessionCoordinator } from '../../../src/features/authentication/application/session-coordinator.js';
import { AuthError } from '../../../src/features/authentication/domain/auth-error.js';
import type {
  AuthEvent,
  AuthResolution,
} from '../../../src/features/authentication/application/auth-gateway.js';
import type { OwnProfile } from '../../../src/features/authentication/domain/session-state.js';

const identity = {
  userId: '11111111-1111-4111-8111-111111111111',
  email: 'unit@example.invalid',
  emailConfirmed: true,
  isAnonymous: false,
  suggestedDisplayName: 'Nombre registrado',
  suggestedPhone: '999111222',
} as const;
const registration = {
  displayName: identity.suggestedDisplayName,
  phone: identity.suggestedPhone,
  email: identity.email,
  password: 'unit-only-strong-password',
};
function fixture() {
  let listener: (event: AuthEvent) => void = () => {};
  let expire = () => {};
  const observed: string[] = [],
    writes: OwnProfile[] = [];
  const control = {
    restore: async (): Promise<AuthResolution> => ({
      kind: 'confirmation-required',
    }),
    profile: null as OwnProfile | null,
  };
  const app = createSessionCoordinator({
    auth: {
      subscribe: (next) => {
        listener = next;
        return () => {};
      },
      register: async () => ({ kind: 'confirmation-required' }),
      completeCallback: async () => ({ kind: 'authenticated', identity }),
      restoreAndVerify: () => control.restore(),
      invalidateSession() {},
    },
    profiles: {
      getOwnProfile: async () => control.profile,
      ensureOwnProfile: async (input) => {
        const profile = { ...input, userId: identity.userId };
        writes.push(profile);
        control.profile = profile;
        return profile;
      },
    },
    startRestoreDeadline: (callback) => {
      expire = callback;
      return () => {};
    },
  });
  app.subscribe(() => observed.push(app.getSnapshot().kind));
  return {
    app,
    control,
    observed,
    writes,
    emit: (e: AuthEvent) => listener(e),
    expire: () => expire(),
  };
}
test('signup confirmation preserves public snapshot through pagehide and repeated focus, without granting authority', async () => {
  const f = fixture();
  await f.app.register(registration);
  const pending = f.app.getSnapshot();
  f.observed.length = 0;
  f.app.invalidateSession('lifecycle');
  await Promise.all([f.app.restoreAndVerify(), f.app.restoreAndVerify()]);
  assert.equal(f.app.getSnapshot(), pending);
  assert.deepEqual(f.observed, []);
  await f.app.completeCallback({ code: 'one-use', purpose: 'confirmation' });
  const state = f.app.getSnapshot();
  assert.equal(state.kind, 'ready');
  if (state.kind === 'ready')
    assert.equal(state.profile.phone, registration.phone);
  assert.equal(f.writes.length, 1);
  f.app.dispose();
});
test('fresh callback uses verified personal suggestions and never overwrites an existing profile', async () => {
  const f = fixture();
  await f.app.completeCallback({ code: 'fresh', purpose: 'confirmation' });
  assert.equal(f.writes[0].phone, identity.suggestedPhone);
  f.control.restore = async () => ({ kind: 'authenticated', identity });
  await f.app.restoreAndVerify();
  assert.equal(f.writes.length, 1);
  f.app.dispose();
});
test('pending verification failure stays on public confirmation and clears the error after recovery', async () => {
  const f = fixture();
  await f.app.register(registration);
  f.observed.length = 0;
  f.control.restore = async () => {
    throw new AuthError('network-unavailable');
  };
  await f.app.restoreAndVerify();
  let state = f.app.getSnapshot();
  assert.equal(state.kind, 'confirmation-required');
  if (state.kind === 'confirmation-required')
    assert.equal(state.error, 'network-unavailable');
  assert(!f.observed.includes('resolving'));
  f.control.restore = async () => ({ kind: 'confirmation-required' });
  await f.app.restoreAndVerify();
  state = f.app.getSnapshot();
  if (state.kind === 'confirmation-required')
    assert.equal(state.error, undefined);
  f.app.dispose();
});
test('expired background verification cannot restore a delayed actor or remove pending confirmation UI', async () => {
  const f = fixture();
  await f.app.register(registration);
  let release!: (value: AuthResolution) => void;
  f.control.restore = () =>
    new Promise((resolve) => {
      release = resolve;
    });
  const pending = f.app.restoreAndVerify();
  f.expire();
  await pending;
  const state = f.app.getSnapshot();
  assert.equal(state.kind, 'confirmation-required');
  if (state.kind === 'confirmation-required')
    assert.equal(state.error, 'network-unavailable');
  release({ kind: 'authenticated', identity });
  await Promise.resolve();
  assert.equal(f.app.getSnapshot().kind, 'confirmation-required');
  assert.equal(f.writes.length, 0);
  f.app.dispose();
});
test('real signout and an explicit absent session do not inherit pending public state', async () => {
  const f = fixture();
  await f.app.register(registration);
  f.control.restore = async () => ({ kind: 'signed-out' });
  await f.app.restoreAndVerify();
  assert.equal(f.app.getSnapshot().kind, 'signed-out');
  await f.app.register(registration);
  f.emit({ kind: 'signed-out' });
  assert.equal(f.app.getSnapshot().kind, 'signed-out');
  f.app.dispose();
});
