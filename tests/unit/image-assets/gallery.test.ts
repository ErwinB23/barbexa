import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGallery,
  galleryMove,
  galleryConfiguration,
} from '../../../src/features/image-assets/application/gallery';
import type { ImageGateway } from '../../../src/features/image-assets/application/image-gateway';
import { ImageError } from '../../../src/features/image-assets/domain/types';
const id = '11111111-1111-4111-8111-111111111111';
const empty = { revision: '0', photo: 'absent', images: [] };
const ready = {
  revision: '1',
  photo: 'ready',
  images: [{ imageId: id, width: 800, height: 1200 }],
};
test('gallery upload recovers a lost response without duplicating transfers', async () => {
  let puts = 0,
    writes = 0;
  const stages: string[] = [];
  const gateway: ImageGateway = {
    identityScope: () => 'owner',
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {
      puts++;
    },
    control: async (c) => {
      assert.equal(c.barbershopId, 'shop');
      if (c.action === 'list-shop-gallery') return empty;
      if (c.action === 'prepare-gallery-upload')
        return { uploadId: id, transfer: {} };
      if (c.action === 'get-gallery-operation')
        return { state: 'committed', result: ready };
      writes++;
      throw new ImageError('STORAGE_UNAVAILABLE');
    },
  };
  const app = createGallery(gateway, 'shop', () => id);
  assert.deepEqual(await app.read('administration'), empty);
  await app.add(
    '0',
    {
      declaration: { mime: 'image/png', bytes: 1 },
      bytes: new Uint8Array([1]),
    },
    (stage) => stages.push(stage),
  );
  assert.equal(puts, 1);
  assert.equal(writes, 1);
  assert.equal(app.isPending(), false);
  assert.deepEqual(stages, [
    'preparing',
    'uploading',
    'processing',
    'recovering',
  ]);
});
test('gallery movement preserves an exact permutation and rejects invalid indices', () => {
  const ids = ['a', 'b', 'c'];
  assert.deepEqual(galleryMove(ids, 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(ids, ['a', 'b', 'c']);
  assert.throws(() => galleryMove(ids, -1, 0));
  assert.throws(() => galleryMove(ids, 0, 3));
});

const selection = {
  declaration: { mime: 'image/png' as const, bytes: 1 },
  bytes: new Uint8Array([1]),
};
function gateway(
  control: ImageGateway['control'],
  scope: () => string | null = () => 'owner',
): ImageGateway {
  return {
    identityScope: scope,
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {},
    control,
  };
}
test('gallery configuration validates bounded, unique image references', () => {
  assert.deepEqual(galleryConfiguration(ready), ready);
  for (const raw of [
    null,
    {},
    { ...ready, revision: 'bad' },
    { ...ready, photo: 'absent' },
    { ...ready, images: [...ready.images, ...ready.images] },
    { ...ready, images: [{ imageId: id, width: 0, height: 900 }] },
    { ...ready, images: [{ imageId: 'forged', width: 900, height: 900 }] },
  ])
    assert.throws(() => galleryConfiguration(raw));
});
test('gallery remove and reorder recover durable receipts and keep pending command identity', async () => {
  const commands: Record<string, unknown>[] = [];
  let failed = true;
  const app = createGallery(
    gateway(async (command) => {
      commands.push(command);
      if (command.action === 'get-gallery-operation')
        return { state: 'not-found' };
      if (failed) throw new ImageError('STORAGE_UNAVAILABLE');
      return ready;
    }),
    'shop',
    () => id,
  );
  const change = { kind: 'reorder' as const, imageIds: [id] };
  await assert.rejects(app.change('0', change));
  assert.equal(app.isPending(), true);
  await assert.rejects(app.add('0', selection));
  failed = false;
  assert.deepEqual(
    await app.change('99', { kind: 'remove', imageId: id }),
    ready,
  );
  assert.deepEqual(commands[0], commands[2]);
  assert.equal(app.isPending(), false);
  const recovered = createGallery(
    gateway(async (command) => {
      if (command.action === 'get-gallery-operation')
        return { state: 'committed', result: empty };
      throw new ImageError('STORAGE_UNAVAILABLE');
    }),
    'shop',
    () => id,
  );
  assert.deepEqual(
    await recovered.change('0', { kind: 'remove', imageId: id }),
    empty,
  );
});
test('gallery authorization and malformed change errors clear terminal operations', async () => {
  let scope: string | null = 'owner';
  const app = createGallery(
    gateway(
      async () => {
        throw new ImageError('FORBIDDEN');
      },
      () => scope,
    ),
    'shop',
    () => id,
  );
  await assert.rejects(app.change('0', { kind: 'remove', imageId: id }));
  assert.equal(app.isPending(), false);
  await assert.rejects(app.change('0', { kind: 'remove', imageId: 'bad' }));
  await assert.rejects(app.change('0', { kind: 'reorder', imageIds: ['bad'] }));
  await assert.rejects(
    app.change('0', { kind: 'reorder', imageIds: [id, id] }),
  );
  scope = null;
  await assert.rejects(app.change('0', { kind: 'remove', imageId: id }));
});
test('gallery discards pending and arriving results after a session change', async () => {
  let scope = 'owner',
    failure = true;
  const app = createGallery(
    gateway(
      async (command) => {
        if (command.action === 'get-gallery-operation')
          return { state: 'pending' };
        if (failure) throw new ImageError('STORAGE_UNAVAILABLE');
        scope = 'another';
        return ready;
      },
      () => scope,
    ),
    'shop',
    () => id,
  );
  await assert.rejects(app.change('0', { kind: 'remove', imageId: id }));
  scope = 'other';
  await assert.rejects(app.change('0', { kind: 'remove', imageId: id }));
  assert.equal(app.isPending(), false);
  failure = false;
  await assert.rejects(app.change('0', { kind: 'remove', imageId: id }));
  assert.equal(app.isPending(), false);
});
test('gallery upload recovery does not reuse a rejected staging transfer', async () => {
  const app = createGallery(
    gateway(async (command) => {
      if (command.action === 'prepare-gallery-upload')
        return { uploadId: id, transfer: {} };
      if (command.action === 'get-gallery-operation')
        return { state: 'pending' };
      if (command.action === 'get-upload-state') return { state: 'rejected' };
      throw new ImageError('STORAGE_UNAVAILABLE');
    }),
    'shop',
    () => id,
  );
  await assert.rejects(app.add('0', selection));
  assert.equal(app.isPending(), false);
});
test('gallery mutations cannot run concurrently or bypass an unresolved upload', async () => {
  let release!: (value: unknown) => void;
  const app = createGallery(
    gateway((command) => {
      if (command.action === 'prepare-gallery-upload')
        return new Promise((resolve) => {
          release = resolve;
        });
      if (command.action === 'get-gallery-operation')
        return Promise.resolve({ state: 'pending' });
      if (command.action === 'get-upload-state')
        return Promise.resolve({ state: 'validating' });
      return Promise.reject(new ImageError('STORAGE_UNAVAILABLE'));
    }),
    'shop',
    () => id,
  );
  const uploading = app.add('0', selection);
  await assert.rejects(app.add('0', selection));
  await assert.rejects(app.change('0', { kind: 'remove', imageId: id }));
  release({ uploadId: id, transfer: {} });
  await assert.rejects(uploading);
  assert.equal(app.isPending(), true);
  await assert.rejects(app.change('0', { kind: 'remove', imageId: id }));
});
