import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function fixture(overrides = {}) {
  const cache = new Map();
  function load(file) {
    if (!fs.existsSync(file))
      file = ['.tsx', '.ts'].map((x) => file + x).find(fs.existsSync);
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText;
    vm.runInThisContext(`(function(require,module,exports){${code}\n})`)(
      (n) => {
        if (Object.hasOwn(overrides, n)) return overrides[n];
        if (n === 'expo-router')
          return { Link: (props) => React.createElement('a', props) };
        if (n.endsWith('/app-button'))
          return {
            AppButton: ({ label }) =>
              React.createElement('button', null, label),
          };
        if (n.endsWith('/success-toast')) return { SuccessToast: () => null };
        if (n === 'react-native')
          return {
            View: ({ children }) => React.createElement('div', null, children),
            Text: ({ children }) => React.createElement('span', null, children),
            Platform: { OS: 'web' },
          };
        return n.startsWith('.')
          ? load(path.resolve(path.dirname(file), n))
          : require(n);
      },
      module,
      module.exports,
    );
    return module.exports;
  }
  return load;
}

test('visual identity card exposes two independent editors and no additional tab', () => {
  const load = fixture(),
    { ImageContext } = load(
      path.resolve('src/features/image-assets/presentation/image-context.tsx'),
    ),
    { ShopPhotoContext } = load(
      path.resolve('src/shared/ui/shop-photo-context.tsx'),
    ),
    { ShopPhotoComposition } = load(
      path.resolve('src/composition/shop-photo-composition.tsx'),
    );
  const gateway = {
    identityScope: () => 'owner',
    control: async () => ({ revision: '0', photo: 'absent' }),
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {},
  };
  function Management() {
    return React.useContext(ShopPhotoContext).editor('shop');
  }
  const html = renderToStaticMarkup(
    React.createElement(
      ImageContext.Provider,
      { value: gateway },
      React.createElement(
        ShopPhotoComposition,
        null,
        React.createElement(Management),
      ),
    ),
  );
  assert.match(html, /Identidad visual/);
  assert.match(html, /Fotografía de portada/);
  assert.match(html, /Perfil de barbería/);
  assert.match(html, /Guardar portada/);
  assert.match(html, /Guardar perfil/);
  assert.equal((html.match(/type="file"/g) || []).length, 2);
  assert.doesNotMatch(html, /<nav/);
});
test('public header supports all four cover/profile states while retaining the shop name', () => {
  const load = fixture(),
    { ShopPhotoContext } = load(
      path.resolve('src/shared/ui/shop-photo-context.tsx'),
    ),
    { ShopDetailWeb } = load(
      path.resolve(
        'src/features/reservations/presentation/shop-detail.web.tsx',
      ),
    );
  for (const cover of [false, true])
    for (const profile of [false, true]) {
      const html = renderToStaticMarkup(
        React.createElement(
          ShopPhotoContext.Provider,
          {
            value: {
              editor: null,
              render: cover
                ? () =>
                    React.createElement('img', {
                      'data-cover': 'custom',
                      src: 'blob:cover',
                      alt: 'Portada',
                    })
                : null,
              profile: profile
                ? () =>
                    React.createElement('img', {
                      'data-profile': 'custom',
                      src: 'blob:logo',
                      alt: 'Perfil',
                    })
                : null,
            },
          },
          React.createElement(ShopDetailWeb, {
            offer: {
              barbershopId: 'shop',
              name: 'Barbería sintética',
              address: '',
              publicContact: '',
              publicationState: 'published',
              services: [],
              professionals: [],
              capabilities: [],
              shopHours: [],
              shopClosures: [],
            },
            phase: 'ready',
            query: '',
            now: 0,
            onReserve() {},
            onRetry() {},
          }),
        ),
      );
      const mark = html.match(
        /<div class="bx-sd-mark"[^>]*>([\s\S]*?)<\/div>/,
      )?.[1];
      assert.ok(mark);
      assert.doesNotMatch(mark, /Barbería sintética|<span/);
      assert.ok(html.includes('<h1>Barbería sintética</h1>'));
      assert.equal(mark.includes('data-profile="custom"'), profile);
      assert.equal(mark.includes('<svg'), !profile);
      assert.equal(html.includes('data-cover="custom"'), cover);
    }
});
test('shop profile renders full image and restores scissors after an image error', () => {
  let image = 'blob:profile';
  const load = fixture({
    react: {
      ...React,
      useState: () => [
        image,
        (value) => {
          image = value;
        },
      ],
      useEffect() {},
    },
  });
  const { ShopPhotoWeb } = load(
    path.resolve('src/features/image-assets/presentation/shop-photo.web.tsx'),
  );
  const node = ShopPhotoWeb({
    gateway: {},
    shopId: 'shop',
    name: 'Barbería sintética',
    purpose: 'profile',
  });
  assert.equal(node.type, 'img');
  assert.equal(node.props.className, 'bx-shop-profile-image');
  node.props.onError();
  assert.equal(image, null);
  const fallback = ShopPhotoWeb({
    gateway: {},
    shopId: 'shop',
    name: 'Barbería sintética',
    purpose: 'profile',
  });
  assert.match(renderToStaticMarkup(fallback), /<svg/);
});
