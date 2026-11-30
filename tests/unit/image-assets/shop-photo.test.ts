import test from 'node:test';
import assert from 'node:assert/strict';
import { createShopPhoto } from '../../../src/features/image-assets/application/shop-photo';
import { ImageError } from '../../../src/features/image-assets/domain/types';
import type { ImageGateway } from '../../../src/features/image-assets/application/image-gateway';
const ready = { revision: '1', photo: 'ready' },
  absent = { revision: '0', photo: 'absent' };
test('shop save and lost response reuse a receipt without another transfer', async () => {
  let puts = 0,
    writes = 0;
  const gateway: ImageGateway = {
    identityScope: () => 'owner',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {
      puts++;
    },
    control: async (c) => {
      assert.equal(c.barbershopId, 'shop-A');
      if (c.action === 'get-shop-configuration') return absent;
      if (c.action === 'prepare-shop-upload')
        return { uploadId: 'upload', transfer: {} };
      if (c.action === 'get-shop-operation')
        return { state: 'committed', result: ready };
      writes++;
      throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
  let id = 0;
  const app = createShopPhoto(gateway, 'shop-A', () => String(++id));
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

test('shop recovery checks the consumed upload without inventing another tenant context', async () => {
  const commands: Record<string, unknown>[] = [];
  const gateway: ImageGateway = {
    identityScope: () => 'owner',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {},
    control: async (command) => {
      commands.push(command);
      if (command.action === 'prepare-shop-upload')
        return { uploadId: 'owned', transfer: {} };
      if (command.action === 'get-shop-operation') return { state: 'pending' };
      if (command.action === 'get-upload-state') return { state: 'rejected' };
      throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
  const app = createShopPhoto(gateway, 'shop-A', () => 'request');
  await assert.rejects(
    app.save('0', {
      kind: 'replace',
      image: {
        declaration: { mime: 'image/png', bytes: 1 },
        bytes: new Uint8Array([1]),
      },
    }),
    (error) => error instanceof ImageError && error.code === 'UPLOAD_EXPIRED',
  );
  assert.deepEqual(commands.at(-1), {
    action: 'get-upload-state',
    uploadId: 'owned',
  });
  assert.equal(app.isPending(), false);
});
