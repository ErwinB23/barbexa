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
function fixture() {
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

test('shop editor reuses the photo editor with horizontal preview and shop-specific copy', () => {
  const load = fixture();
  const { PersonalPhotoWeb } = load(
    path.resolve(
      'src/features/image-assets/presentation/personal-photo.web.tsx',
    ),
  );
  const gateway = {
    identityScope: () => 'owner',
    control: async () => ({ revision: '0', photo: 'absent' }),
    read: async () => ({ state: 'absent', bytes: null }),
    upload: async () => {},
  };
  const html = renderToStaticMarkup(
    React.createElement(PersonalPhotoWeb, {
      gateway,
      shopId: 'shop-A',
      select: async () => {
        throw Error('NOT_CALLED');
      },
    }),
  );
  assert.match(html, /Fotografía de portada/);
  assert.match(html, /16:9/);
  assert.match(html, /Guardar portada/);
  assert.doesNotMatch(html, /perfiles profesionales visibles/);
});
test('shop reader renders the alternative without public storage URLs or account identity', () => {
  const load = fixture();
  const { ShopPhotoWeb } = load(
    path.resolve('src/features/image-assets/presentation/shop-photo.web.tsx'),
  );
  const html = renderToStaticMarkup(
    React.createElement(ShopPhotoWeb, {
      gateway: {},
      shopId: 'shop-A',
      name: 'Barbería sintética',
    }),
  );
  assert.match(html, /Imagen alternativa de Barbería sintética/);
  assert.match(html, /Imagen ilustrativa/);
  assert.doesNotMatch(html, /storage\/v1|userId/);
});

test('management renders the injected shop editor inside its existing settings layout', () => {
  const load = fixture();
  const { ShopSettingsWeb } = load(
    path.resolve(
      'src/features/barbershop-operation/presentation/shop-settings-web.tsx',
    ),
  );
  const html = renderToStaticMarkup(
    React.createElement(ShopSettingsWeb, {
      title: 'Barbería sintética',
      contact: '',
      address: '',
      policies: {},
      data: null,
      disabled: false,
      loading: false,
      canPublish: true,
      photoEditor: React.createElement(
        'div',
        { 'data-shop-editor': 'owned-shop' },
        'Editar portada',
      ),
      onContact() {},
      onAddress() {},
      onPolicy() {},
      onSave() {},
      onPublication() {},
    }),
  );
  assert.match(html, /data-shop-editor="owned-shop"/);
  assert.ok(
    html.indexOf('data-shop-editor') < html.indexOf('bx-shop-settings-rules"'),
  );
});
