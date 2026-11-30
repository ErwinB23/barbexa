import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createCoreLoader } from '../booking/load-core.mjs';
const { profileVisibleBounds } = createCoreLoader()(
  'src/features/image-assets/presentation/profile-framing.web.ts',
);
test('profile framing removes transparent padding before filling the square', () => {
  const pixels = new Uint8ClampedArray(4 * 4 * 4);
  for (let y = 0; y < 4; y++)
    for (let x = 1; x < 3; x++) pixels[(y * 4 + x) * 4 + 3] = 255;
  assert.deepEqual(
    { ...profileVisibleBounds(4, 4, pixels) },
    {
      x: 1,
      y: 0,
      width: 2,
      height: 4,
    },
  );
  pixels.fill(255);
  assert.deepEqual(
    { ...profileVisibleBounds(4, 4, pixels) },
    {
      x: 0,
      y: 0,
      width: 4,
      height: 4,
    },
  );
  pixels.fill(0);
  assert.equal(profileVisibleBounds(4, 4, pixels), null);
});

test('display framing trims old padding, releases the bitmap and keeps the original on failure', async () => {
  const pixels = new Uint8ClampedArray(4 * 4 * 4);
  for (let y = 0; y < 4; y++)
    for (let x = 1; x < 3; x++) pixels[(y * 4 + x) * 4 + 3] = 255;
  let closed = 0,
    drawn = null;
  const result = new Blob(['display-only']),
    original = new Blob(['stored']);
  const module = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync(
      'src/features/image-assets/presentation/profile-framing.web.ts',
      'utf8',
    ),
    { compilerOptions: { module: ts.ModuleKind.CommonJS } },
  ).outputText;
  vm.runInNewContext(`(function(module,exports){${code}})`, {
    createImageBitmap: async () => ({
      width: 4,
      height: 4,
      close() {
        closed++;
      },
    }),
    document: {
      createElement: () => ({
        getContext: () => ({
          drawImage(...args) {
            drawn = args.slice(1);
          },
          getImageData: () => ({ data: pixels }),
        }),
        toBlob: (callback) => callback(result),
      }),
    },
  })(module, module.exports);
  assert.equal(await module.exports.frameShopProfile(original), result);
  assert.deepEqual(drawn, [1, 0, 2, 4, 0, 0, 2, 4]);
  assert.equal(closed, 1);
  const fallback = createCoreLoader()(
    'src/features/image-assets/presentation/profile-framing.web.ts',
  );
  assert.equal(await fallback.frameShopProfile(original), original);
});
