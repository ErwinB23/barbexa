import assert from 'node:assert/strict';
import test from 'node:test';
import { createYapeImageSettings } from '../../../src/features/image-assets/application/yape-image-settings';
import type { ImageGateway } from '../../../src/features/image-assets/application/image-gateway';
import { ImageError } from '../../../src/features/image-assets/domain/types';
const saved = {
  barbershopId: 'shop',
  noShowToleranceMin: 10,
  yapeInstructions: 'instructions',
  revision: '4',
  qr: 'ready' as const,
};
test('a successful upload saves once and replays the same operation without preparing another intent', async () => {
  let puts = 0,
    prepares = 0;
  const gateway: ImageGateway = {
    identityScope: () => 'actor',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {
      puts++;
    },
    control: async (input) => {
      if (input.action === 'get-yape-configuration') return saved;
      if (input.action === 'prepare-upload') {
        prepares++;
        return {
          uploadId: 'upload',
          transfer: { bucket: 'image-staging', objectKey: 'generated' },
        };
      }
      return { ...saved, revision: '5' };
    },
  };
  const app = createYapeImageSettings(gateway, 'shop', () => 'prepare');
  await app.read();
  const change = {
    kind: 'replace' as const,
    image: {
      declaration: { mime: 'image/png' as const, bytes: 1 },
      bytes: new Uint8Array([1]),
    },
  };
  assert.equal((await app.save('save', saved, change)).revision, '5');
  await app.save('save', saved, change);
  assert.equal(puts, 1);
  assert.equal(prepares, 1);
});
test('malformed prepare results cannot trigger a transfer or confirmation', async () => {
  let puts = 0;
  const gateway: ImageGateway = {
    identityScope: () => 'actor',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {
      puts++;
    },
    control: async (input) =>
      input.action === 'get-yape-configuration' ? saved : null,
  };
  const app = createYapeImageSettings(gateway, 'shop', () => 'prepare');
  await app.read();
  await assert.rejects(
    app.save('request', saved, {
      kind: 'replace',
      image: {
        declaration: { mime: 'image/png', bytes: 1 },
        bytes: new Uint8Array([1]),
      },
    }),
    /STORAGE_UNAVAILABLE/,
  );
  assert.equal(puts, 0);
});
test('saving an image binds its draft to a revision and retries an uncertain PUT without another upload', async () => {
  const calls: Record<string, unknown>[] = [];
  let puts = 0;
  const gateway: ImageGateway = {
    identityScope: () => 'actor:1',
    read: async () => ({ state: 'absent', bytes: null }),
    async control(command) {
      calls.push({ ...command });
      if (command.action === 'get-yape-configuration') return saved;
      if (command.action === 'prepare-upload')
        return {
          uploadId: 'upload',
          transfer: { bucket: 'image-staging', objectKey: 'generated' },
        };
      return { ...saved, revision: '5' };
    },
    async upload() {
      puts++;
      throw Error('NETWORK_UNCERTAIN');
    },
  };
  const app = createYapeImageSettings(gateway, 'shop', () => 'prepare');
  await app.read();
  const change = {
    kind: 'replace' as const,
    image: {
      declaration: { mime: 'image/png' as const, bytes: 3 },
      bytes: new Uint8Array([1, 2, 3]),
    },
  };
  await assert.rejects(app.save('request', saved, change));
  assert.deepEqual(await app.save('request', saved, change), {
    ...saved,
    revision: '5',
  });
  assert.equal(puts, 1);
  assert.equal(calls.at(-1)?.expectedRevision, '4');
  assert.equal(calls.at(-1)?.requestId, 'request');
});
test('a successful remove replay retains its original request and revision instead of silently changing them', async () => {
  const calls: Record<string, unknown>[] = [];
  const gateway: ImageGateway = {
    identityScope: () => 'actor:1',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {
      throw Error('NO_UPLOAD');
    },
    control: async (input) => {
      calls.push({ ...input });
      return saved;
    },
  };
  const app = createYapeImageSettings(gateway, 'shop', () => 'unused');
  await app.read();
  await app.save('remove', saved, { kind: 'remove', confirmed: true });
  await app.save('remove', saved, { kind: 'remove', confirmed: true });
  assert.deepEqual(calls[1], calls[2]);
  assert.equal(calls[1].expectedRevision, '4');
});

for (const terminal of ['rejected', 'expired', 'cancelled'])
  test(`a ${terminal} upload unlocks a new explicit save instead of retrying a dead intent forever`, async () => {
    let prepares = 0;
    const gateway: ImageGateway = {
      identityScope: () => 'actor',
      read: async () => ({ state: 'absent', bytes: null }),
      upload: async () => {},
      control: async (input) => {
        if (input.action === 'get-yape-configuration') return saved;
        if (input.action === 'prepare-upload') {
          prepares++;
          return { uploadId: 'upload-' + prepares, transfer: {} };
        }
        if (input.action === 'get-operation-state')
          return { state: 'pending', result: null };
        if (input.action === 'get-upload-state')
          return { state: terminal, result: null };
        if (prepares === 1) throw new ImageError('STORAGE_UNAVAILABLE');
        return { ...saved, revision: '5' };
      },
    };
    const app = createYapeImageSettings(
      gateway,
      'shop',
      () => 'prepare-' + prepares,
    );
    const change = {
      kind: 'replace' as const,
      image: {
        declaration: { mime: 'image/png' as const, bytes: 1 },
        bytes: new Uint8Array([1]),
      },
    };
    await app.read();
    await assert.rejects(app.save('first', saved, change), /UPLOAD_EXPIRED/);
    assert.equal(
      (await app.save('new-explicit-request', saved, change)).revision,
      '5',
    );
    assert.equal(prepares, 2);
  });

test('a lost commit response is recovered from the authorized operation receipt without another write', async () => {
  const actions: unknown[] = [];
  const gateway: ImageGateway = {
    identityScope: () => 'actor',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {
      throw Error('NO_TRANSFER_EXPECTED');
    },
    control: async (input) => {
      actions.push(input.action);
      if (input.action === 'get-yape-configuration') return saved;
      if (input.action === 'get-operation-state')
        return {
          state: 'committed',
          result: { ...saved, qr: 'absent', revision: '5' },
        };
      throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
  const app = createYapeImageSettings(gateway, 'shop', () => 'unused');
  await app.read();
  assert.equal(
    (await app.save('remove', saved, { kind: 'remove', confirmed: true }))
      .revision,
    '5',
  );
  assert.deepEqual(actions, [
    'get-yape-configuration',
    'save-yape-configuration',
    'get-operation-state',
  ]);
});

for (const variant of [
  'unknown-error',
  'forbidden',
  'lookup-failed',
  'upload-lookup-failed',
  'null-state',
  'malformed-state',
  'unknown-state',
  'missing-receipt',
  'not-found',
  'null-upload',
  'malformed-upload',
  'prepared-upload',
  'changed-session',
  'invalid-receipt',
])
  test(`reconciliation preserves uncertainty or rejects safely: ${variant}`, async () => {
    let scope = 'actor';
    const original =
      variant === 'unknown-error'
        ? Error('UNKNOWN')
        : new ImageError(
            variant === 'forbidden' ? 'FORBIDDEN' : 'VALIDATION_UNAVAILABLE',
          );
    const gateway: ImageGateway = {
      identityScope: () => scope,
      read: async () => ({ state: 'absent', bytes: null }),
      upload: async () => {},
      control: async (input) => {
        if (input.action === 'get-yape-configuration') return saved;
        if (input.action === 'prepare-upload')
          return { uploadId: 'upload', transfer: {} };
        if (input.action === 'get-operation-state') {
          if (variant === 'lookup-failed') throw Error('STATUS_UNAVAILABLE');
          if (variant === 'null-state') return null;
          if (variant === 'malformed-state') return {};
          if (variant === 'unknown-state') return { state: 'invalid' };
          if (variant === 'missing-receipt') return { state: 'committed' };
          if (variant === 'invalid-receipt')
            return { state: 'committed', result: {} };
          if (variant === 'changed-session') scope = 'another-actor';
          return { state: variant === 'not-found' ? 'not-found' : 'pending' };
        }
        if (input.action === 'get-upload-state') {
          if (variant === 'upload-lookup-failed')
            throw Error('STATUS_UNAVAILABLE');
          if (variant === 'null-upload') return null;
          if (variant === 'malformed-upload') return {};
          return { state: 'prepared' };
        }
        throw original;
      },
    };
    const app = createYapeImageSettings(gateway, 'shop', () => 'prepare');
    await app.read();
    const change =
      variant === 'not-found'
        ? { kind: 'keep' as const }
        : {
            kind: 'replace' as const,
            image: {
              declaration: { mime: 'image/png' as const, bytes: 1 },
              bytes: new Uint8Array([1]),
            },
          };
    await assert.rejects(
      app.save('request', saved, change),
      (error: unknown) => {
        if (variant === 'changed-session')
          return (
            error instanceof ImageError && error.code === 'UNAUTHENTICATED'
          );
        if (variant === 'invalid-receipt')
          return (
            error instanceof ImageError && error.code === 'STORAGE_UNAVAILABLE'
          );
        return error === original;
      },
    );
  });
