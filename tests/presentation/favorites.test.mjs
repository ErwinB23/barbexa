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

const shop = {
  barbershopId: '11111111-1111-4111-8111-111111111111',
  name: 'Barbería sintética',
  address: 'Dirección',
  publicContact: 'Contacto',
  publicationState: 'published',
};
test('favorites accordion opens and closes through its header without changing cards', () => {
  let open = false;
  const load = fixture({
    react: {
      ...React,
      useState: () => [
        open,
        (update) => {
          open = update(open);
        },
      ],
      useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
    },
  });
  const { FavoriteHome } = load(
    path.resolve('src/features/favorites/presentation/favorites.web.tsx'),
  );
  const props = { app: app(), renderCard: () => null, onOpen() {} };
  for (const expected of [false, true, false]) {
    const tree = FavoriteHome(props);
    const button = tree.props.children.find(
      (child) => child?.type === 'button',
    );
    assert.equal(button.props['aria-expanded'], expected);
    const body = tree.props.children.find(
      (child) => child?.props?.id === 'bx-favorites-body',
    );
    assert.equal(body.props.inert, !expected);
    button.props.onClick();
  }
});
function app(view = {}) {
  const snapshot = {
    phase: 'ready',
    shops: [],
    pending: [],
    errors: {},
    ...view,
  };
  return {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    read: async () => {},
    toggle: async () => {},
  };
}
test('favorites start collapsed, expose accessible controls and retain existing explore navigation', () => {
  const load = fixture();
  const { FavoriteHome, FavoriteHeart, favoriteStyles } = load(
    path.resolve('src/features/favorites/presentation/favorites.web.tsx'),
  );
  const html = renderToStaticMarkup(
    React.createElement(FavoriteHome, {
      app: app(),
      renderCard: () => null,
      onOpen() {},
    }),
  );
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /inert=""/);
  assert.match(html, /Tus barberías favoritas/);
  assert.match(html, /Todavía no tienes barberías favoritas/);
  assert.match(html, /account\?view=explore/);
  assert.match(favoriteStyles, /prefers-reduced-motion/);
  for (const saved of [false, true]) {
    const heart = renderToStaticMarkup(
      React.createElement(FavoriteHeart, {
        app: app({ shops: saved ? [shop] : [] }),
        shop,
      }),
    );
    assert.match(heart, new RegExp('aria-pressed="' + saved + '"'));
    assert.match(heart, saved ? /Retirar barbería/ : /Agregar barbería/);
  }
  const busy = renderToStaticMarkup(
    React.createElement(FavoriteHeart, {
      app: app({ pending: [shop.barbershopId] }),
      shop,
    }),
  );
  assert.match(busy, /disabled=""/);
  const error = renderToStaticMarkup(
    React.createElement(FavoriteHeart, {
      app: app({
        errors: { [shop.barbershopId]: 'DEPENDENCY_UNAVAILABLE' },
        pending: [shop.barbershopId],
      }),
      shop,
    }),
  );
  assert.match(error, /Reintentar cambio/);
  assert.doesNotMatch(error, /disabled=""/);
  assert.match(error, /role="alert"/);
});
test('favorite cards reuse the catalog component and current contextual photograph', () => {
  const load = fixture();
  const { FavoriteHome } = load(
    path.resolve('src/features/favorites/presentation/favorites.web.tsx'),
  );
  const { ShopCardWeb } = load(
    path.resolve('src/features/reservations/presentation/shop-card.web.tsx'),
  );
  const { ShopPhotoContext } = load(
    path.resolve('src/shared/ui/shop-photo-context.tsx'),
  );
  const card = (s, onOpen) =>
    React.createElement(ShopCardWeb, { key: s.barbershopId, shop: s, onOpen });
  const html = renderToStaticMarkup(
    React.createElement(
      ShopPhotoContext.Provider,
      {
        value: {
          render: () =>
            React.createElement('img', {
              src: 'blob:synthetic',
              alt: 'Portada vigente',
            }),
        },
      },
      React.createElement(FavoriteHome, {
        app: app({ shops: [shop] }),
        renderCard: card,
        onOpen() {},
      }),
    ),
  );
  assert.equal((html.match(/class="bx-shop-card"/g) || []).length, 1);
  assert.match(html, /blob:synthetic/);
  assert.match(html, /Ver barbería/);
  assert.doesNotMatch(html, /Imagen ilustrativa/);
});
test('heart precedes unchanged booking action and favorites lie between recommendations and movements', () => {
  const load = fixture();
  const { ShopFavoritesContext } = load(
    path.resolve('src/shared/ui/shop-favorites-context.tsx'),
  );
  const { ShopDetailWeb } = load(
    path.resolve('src/features/reservations/presentation/shop-detail.web.tsx'),
  );
  const html = renderToStaticMarkup(
    React.createElement(
      ShopFavoritesContext.Provider,
      {
        value: {
          heart: () => React.createElement('button', null, 'HEART-CONTEXT'),
        },
      },
      React.createElement(ShopDetailWeb, {
        offer: {
          ...shop,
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
  assert.ok(
    html.indexOf('HEART-CONTEXT') < html.indexOf('Reservar en esta barbería'),
  );
  const source = fs.readFileSync(
    'src/features/reservations/presentation/private-home-screen.web.tsx',
    'utf8',
  );
  assert.ok(source.indexOf(": 'Barberías'") < source.indexOf('favorites.home'));
  assert.ok(
    source.indexOf('favorites.home') < source.indexOf('Tus movimientos'),
  );
  assert.match(
    fs.readFileSync('src/composition/favorites-composition.tsx', 'utf8'),
    /<ShopCardWeb/,
  );
});
