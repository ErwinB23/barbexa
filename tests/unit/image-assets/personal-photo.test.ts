import test from 'node:test';
import assert from 'node:assert/strict';
import { createPersonalPhoto } from '../../../src/features/image-assets/application/personal-photo';
import { ImageError } from '../../../src/features/image-assets/domain/types';
import type { ImageGateway } from '../../../src/features/image-assets/application/image-gateway';
const ready = { revision: '1', photo: 'ready' },
  absent = { revision: '0', photo: 'absent' };
test('personal save and lost response reuse a receipt without another transfer', async () => {
  let puts = 0,
    writes = 0;
  const gateway: ImageGateway = {
    identityScope: () => 'owner',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {
      puts++;
    },
    control: async (c) => {
      if (c.action === 'get-personal-configuration') return absent;
      if (c.action === 'prepare-personal-upload')
        return { uploadId: 'upload', transfer: {} };
      if (c.action === 'get-personal-operation')
        return { state: 'committed', result: ready };
      writes++;
      throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
  let id = 0;
  const app = createPersonalPhoto(gateway, () => String(++id));
  assert.deepEqual(await app.read(), absent);
  assert.deepEqual(
    await app.save('0', {
      kind: 'replace',
      image: {
        declaration: { mime: 'image/png', bytes: 1 },
        bytes: new Uint8Array([1]),
      },
    }),
    ready,
  );
  assert.equal(puts, 1);
  assert.equal(writes, 1);
  assert.equal(app.isPending(), false);
});

const selection = {
  kind: 'replace' as const,
  image: {
    declaration: { mime: 'image/png' as const, bytes: 1 },
    bytes: new Uint8Array([1]),
  },
};
for (const variant of [
  'remove',
  'unauthenticated',
  'length',
  'declaration',
  'malformed-prepare',
  'prepare-failure',
  'upload-failure',
  'pending',
  'lookup-failure',
  'upload-state-failure',
  'rejected',
  'expired',
  'cancelled',
  'no-receipt-remove',
  'generic',
  'forbidden',
  'invalid-result',
  'changed-session',
  'pending-other-session',
])
  test('personal recovery is safe: ' + variant, async () => {
    let scope: string | null = variant === 'unauthenticated' ? null : 'owner',
      calls = 0,
      puts = 0;
    const original = new ImageError('STORAGE_UNAVAILABLE');
    const gateway: ImageGateway = {
      identityScope: () => scope,
      read: async () => ({ state: 'absent', bytes: null }),
      upload: async () => {
        puts++;
        if (['upload-failure', 'pending-other-session'].includes(variant))
          throw original;
      },
      control: async (c) => {
        if (c.action === 'get-personal-configuration') return absent;
        if (c.action === 'prepare-personal-upload') {
          if (variant === 'malformed-prepare') return null;
          if (variant === 'prepare-failure' && calls++ === 0) throw original;
          return { uploadId: 'upload', transfer: {} };
        }
        if (c.action === 'get-personal-operation') {
          if (variant === 'lookup-failure') throw Error('LOOKUP');
          return { state: 'pending' };
        }
        if (c.action === 'get-upload-state') {
          if (variant === 'upload-state-failure') throw Error('LOOKUP');
          return {
            state: ['rejected', 'expired', 'cancelled'].includes(variant)
              ? variant
              : 'prepared',
          };
        }
        if (variant === 'generic') throw Error('UNKNOWN');
        if (variant === 'forbidden') throw new ImageError('FORBIDDEN');
        if (
          [
            'pending',
            'lookup-failure',
            'upload-state-failure',
            'rejected',
            'expired',
            'cancelled',
            'no-receipt-remove',
          ].includes(variant)
        )
          throw original;
        if (variant === 'invalid-result') return {};
        if (variant === 'changed-session') scope = 'new-owner';
        return ready;
      },
    };
    const app = createPersonalPhoto(gateway, () => 'id');
    const change = ['remove', 'no-receipt-remove'].includes(variant)
      ? { kind: 'remove' as const, confirmed: true as const }
      : variant === 'length'
        ? {
            ...selection,
            image: { ...selection.image, bytes: new Uint8Array() },
          }
        : variant === 'declaration'
          ? {
              ...selection,
              image: {
                ...selection.image,
                declaration: { mime: 'image/png' as const, bytes: 0 },
              },
            }
          : selection;
    if (variant === 'remove') {
      assert.deepEqual(await app.save('0', change), ready);
      return;
    }
    const expected = ['unauthenticated', 'changed-session'].includes(variant)
      ? 'UNAUTHENTICATED'
      : ['length', 'declaration'].includes(variant)
        ? 'INVALID_IMAGE'
        : ['rejected', 'expired', 'cancelled'].includes(variant)
          ? 'UPLOAD_EXPIRED'
          : variant === 'generic'
            ? 'UNKNOWN'
            : variant === 'forbidden'
              ? 'FORBIDDEN'
              : 'STORAGE_UNAVAILABLE';
    await assert.rejects(app.save('0', change), new RegExp(expected));
    if (variant === 'pending-other-session') {
      scope = 'another';
      await assert.rejects(app.save('0', change), /UNAUTHENTICATED/);
    }
    if (['prepare-failure', 'upload-failure'].includes(variant)) {
      assert.deepEqual(await app.save('0', change), ready);
      assert.equal(puts, 1);
    }
    if (
      [
        'rejected',
        'expired',
        'cancelled',
        'generic',
        'forbidden',
        'changed-session',
      ].includes(variant)
    )
      assert.equal(app.isPending(), false);
  });

for (const value of [
  null,
  {},
  { revision: 4, photo: 'ready' },
  { revision: '-1', photo: 'ready' },
  { revision: '0', photo: 'unknown' },
])
  test(
    'malformed personal configuration is not accepted: ' +
      JSON.stringify(value),
    async () => {
      const gateway: ImageGateway = {
        identityScope: () => 'owner',
        read: async () => ({ state: 'absent', bytes: null }),
        upload: async () => {},
        control: async () => value,
      };
      await assert.rejects(
        createPersonalPhoto(gateway, () => 'id').read(),
        /STORAGE_UNAVAILABLE/,
      );
    },
  );
