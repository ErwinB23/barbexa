import assert from 'node:assert/strict';
import test from 'node:test';
import { imageDeclaration } from '../../../src/features/image-assets/domain/types';
import {
  createImageUpload,
  type SelectedImage,
} from '../../../src/features/image-assets/application/image-upload';

test('accepts declared static formats only within the byte budget', () => {
  for (const mime of ['image/png', 'image/jpeg', 'image/webp'])
    assert.deepEqual(imageDeclaration({ mime, bytes: 5242880 }), {
      mime,
      bytes: 5242880,
    });
});
test('declarations reject objects instead of invoking a supplied MIME conversion', () => {
  let called = false;
  assert.throws(
    () =>
      imageDeclaration({
        mime: {
          toString() {
            called = true;
            return 'image/png';
          },
        },
        bytes: 1,
      }),
    /INVALID_IMAGE/,
  );
  assert.equal(called, false);
});

const selected: SelectedImage = {
  declaration: { mime: 'image/png', bytes: 3 },
  bytes: new Uint8Array([1, 2, 3]),
};
test('a network failure retains the draft and exposes uncertainty without retrying the PUT', async () => {
  let puts = 0;
  const control = createImageUpload({
    selection: { select: async () => selected },
    transfer: {
      prepare: async () => ({ uploadId: 'pending' }),
      upload: async () => {
        puts++;
        throw Error('NETWORK');
      },
      cancel: async () => {},
    },
  });
  assert.equal(await control.upload(), null);
  await control.select();
  assert.equal(await control.upload(), null);
  assert.equal(control.snapshot().phase, 'error');
  assert.equal(control.snapshot().error, 'UPLOAD_UNCERTAIN');
  assert.equal(control.snapshot().selection, selected);
  assert.equal(puts, 1);
});
test('a completed old intention is cancelled when selecting a replacement, even if cancellation fails', async () => {
  let attempts = 0;
  const control = createImageUpload({
    selection: { select: async () => selected },
    transfer: {
      prepare: async () => ({ uploadId: 'old' }),
      upload: async () => {},
      cancel: async () => {
        attempts++;
        throw Error('NETWORK');
      },
    },
  });
  await control.select();
  await control.upload();
  await control.select();
  assert.equal(attempts, 1);
  assert.equal(control.snapshot().phase, 'selected');
  await control.cancel();
  assert.equal(control.snapshot().phase, 'idle');
});
test('a late object upload cannot restore a cancelled editor state', async () => {
  let release!: () => void;
  const cancelled: string[] = [];
  const control = createImageUpload({
    selection: { select: async () => selected },
    transfer: {
      prepare: async () => ({ uploadId: 'late' }),
      upload: () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
      cancel: async (id) => {
        cancelled.push(id);
      },
    },
  });
  await control.select();
  const uploading = control.upload();
  await Promise.resolve();
  await control.cancel();
  release();
  assert.equal(await uploading, null);
  assert.equal(control.snapshot().phase, 'idle');
  assert.ok(cancelled.includes('late'));
});
test('unexpected picker exceptions become a safe selection error', async () => {
  const control = createImageUpload({
    selection: {
      select: async () => {
        throw Error('DEVICE_DETAIL');
      },
    },
    transfer: {
      prepare: async () => ({ uploadId: 'unused' }),
      upload: async () => {},
      cancel: async () => {},
    },
  });
  await control.select();
  assert.equal(control.snapshot().error, 'SELECTION_FAILED');
});
function fixture(input: SelectedImage | null = selected) {
  const events: string[] = [];
  const control = createImageUpload({
    selection: {
      async select() {
        return input;
      },
    },
    transfer: {
      async prepare() {
        events.push('prepare');
        return { uploadId: 'upload' };
      },
      async upload(id, bytes) {
        events.push('upload');
        assert.equal(id, 'upload');
        assert.deepEqual([...bytes], [1, 2, 3]);
      },
      async cancel() {
        events.push('cancel');
      },
    },
  });
  return { control, events };
}
test('a selected and uploaded image is a draft, without declaring a successful save', async () => {
  const f = fixture();
  await f.control.select();
  assert.equal(f.control.snapshot().phase, 'selected');
  assert.equal(await f.control.upload(), 'upload');
  assert.equal(f.control.snapshot().phase, 'uploaded');
  assert.deepEqual(f.events, ['prepare', 'upload']);
  assert.equal(f.control.snapshot().selection, selected);
});
test('picker cancellation does not create an upload intention', async () => {
  const f = fixture(null);
  await f.control.select();
  assert.equal(f.control.snapshot().phase, 'idle');
  assert.deepEqual(f.events, []);
});
test('bytes that disagree with their declared size are rejected before transport', async () => {
  const f = fixture({
    ...selected,
    declaration: { mime: 'image/png', bytes: 4 },
  });
  await f.control.select();
  assert.equal(f.control.snapshot().phase, 'error');
  assert.equal(f.control.snapshot().error, 'INVALID_IMAGE');
  assert.deepEqual(f.events, []);
});
test('cancelling while selection is pending discards its late result', async () => {
  let release!: (value: SelectedImage) => void;
  const f = fixture();
  const control = createImageUpload({
    selection: {
      select: () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    },
    transfer: {
      prepare: async () => {
        throw Error('UNEXPECTED_TRANSFER');
      },
      upload: async () => {},
      cancel: async () => {},
    },
  });
  const pending = control.select();
  await control.cancel();
  release(selected);
  await pending;
  assert.equal(control.snapshot().phase, 'idle');
  assert.equal(control.snapshot().selection, null);
  assert.deepEqual(f.events, []);
});
test('a late prepared intention is cancelled rather than uploaded after leaving the editor', async () => {
  let release!: (value: { uploadId: string }) => void;
  const events: string[] = [];
  const control = createImageUpload({
    selection: { select: async () => selected },
    transfer: {
      prepare: () =>
        new Promise((resolve) => {
          release = resolve;
        }),
      upload: async () => {
        events.push('upload');
      },
      cancel: async (id) => {
        events.push(id);
      },
    },
  });
  await control.select();
  const pending = control.upload();
  await control.cancel();
  release({ uploadId: 'late' });
  await pending;
  assert.equal(control.snapshot().phase, 'idle');
  assert.deepEqual(events, ['late']);
});
test('rejects invalid declarations, foreign identity fields and unsafe formats', () => {
  for (const value of [
    null,
    {},
    { mime: 'image/svg+xml', bytes: 100 },
    { mime: 'image/png', bytes: 0 },
    { mime: 'image/png', bytes: 5242881 },
    { mime: 'image/jpeg', bytes: 1.5 },
    { mime: 'image/png', bytes: 30, role: 'administrator' },
  ])
    assert.throws(() => imageDeclaration(value), /INVALID_IMAGE/);
});
