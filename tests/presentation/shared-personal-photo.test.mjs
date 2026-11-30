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
test('account and professional editors consume the same personal photo context and update together', () => {
  const load = fixture(),
    { PersonalPhotoContext } = load(
      path.resolve('src/shared/ui/personal-photo-context.tsx'),
    );
  const { AccountProfileWeb } = load(
    path.resolve(
      'src/features/authentication/presentation/account-profile-web.tsx',
    ),
  );
  const { ProfessionalProfileWeb } = load(
    path.resolve(
      'src/features/barbershop-operation/presentation/professional-profile-web.tsx',
    ),
  );
  const professional = {
    profile: {
      professionalName: 'Synthetic',
      barbershopName: 'Shop',
      active: true,
      memberSince: null,
    },
    checked: true,
    busy: false,
    error: null,
    extended: true,
    draft: {
      professionalName: 'Synthetic',
      description: '',
      instagram: '',
      tiktok: '',
      facebook: '',
    },
    onChange: () => {},
    onSave: () => {},
    onRead: () => {},
  };
  const account = {
    state: {
      kind: 'ready',
      profile: { displayName: 'Synthetic', phone: null },
      identity: { userId: 'own' },
      context: { kind: 'none' },
    },
  };
  const render = (Component, props, url) =>
    renderToStaticMarkup(
      React.createElement(
        PersonalPhotoContext.Provider,
        {
          value: {
            url,
            editor: React.createElement(
              'button',
              { 'data-shared-editor': 'true' },
              'Shared editor',
            ),
          },
        },
        React.createElement(Component, props),
      ),
    );
  for (const url of ['blob:initial', 'blob:updated', null]) {
    for (const [Component, props] of [
      [AccountProfileWeb, account],
      [ProfessionalProfileWeb, professional],
    ]) {
      const html = render(Component, props, url);
      assert.match(html, /data-shared-editor="true"/);
      if (url) assert.ok(html.includes(url));
      else assert.doesNotMatch(html, /src="blob:/);
    }
  }
});
test('personal photo editor presents a compact avatar, styled file chooser and primary save without changing shop editors', () => {
  const load = fixture();
  const { PersonalPhotoWeb } = load(
    path.resolve(
      'src/features/image-assets/presentation/personal-photo.web.tsx',
    ),
  );
  const { PersonalPhotoContext } = load(
    path.resolve('src/shared/ui/personal-photo-context.tsx'),
  );
  function Editor() {
    return React.useContext(PersonalPhotoContext).editor;
  }
  const html = renderToStaticMarkup(
    React.createElement(
      PersonalPhotoWeb,
      { gateway: { identityScope: () => 'synthetic' }, select: async () => {} },
      React.createElement(Editor),
    ),
  );
  assert.match(html, /bx-personal-photo-editor/);
  assert.match(html, /bx-personal-photo-avatar/);
  assert.match(html, /type="file"/);
  assert.match(html, /image\/png,image\/jpeg,image\/webp/);
  assert.match(html, /class="bx-personal-photo-save"/);
  assert.match(html, /Guardar fotografía/);
  assert.match(html, /Retirar fotografía/);
  assert.match(html, /Cancelar \/ consultar/);
  assert.match(html, /::file-selector-button/);
  assert.match(html, /max-width:600px/);
});
