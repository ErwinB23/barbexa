import test from 'node:test';
import assert from 'node:assert/strict';
import { createShopPhoto } from '../../../src/features/image-assets/application/shop-photo';
import { ImageError } from '../../../src/features/image-assets/domain/types';
import type { ImageGateway } from '../../../src/features/image-assets/application/image-gateway';
const ready = { revision: '1', photo: 'ready' },
  absent = { revision: '0', photo: 'absent' };
test('shop profile save and lost response reuse a receipt without another transfer', async () => {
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
      if (c.action === 'get-shop-profile-configuration') return absent;
      if (c.action === 'prepare-shop-profile-upload')
        return { uploadId: 'upload', transfer: {} };
      if (c.action === 'get-shop-profile-operation')
        return { state: 'committed', result: ready };
      writes++;
      throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
  let id = 0;
  const app = createShopPhoto(gateway, 'shop-A', () => String(++id), 'profile');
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
