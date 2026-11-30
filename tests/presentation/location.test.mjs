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
            StyleSheet: { create: (styles) => styles },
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
test('location public view preserves fallback without coordinates and renders exact point when loaded', () => {
  const gateway = { scope: () => 'a' };
  for (const point of [null, { latitude: -12, longitude: -77 }]) {
    const overrides = {
      './map.web': {
        LocationMap: ({ point }) =>
          React.createElement('div', { 'data-point': JSON.stringify(point) }),
      },
      react: {
        ...React,
        useState: (initial) => {
          if (initial === null)
            return [{ point, revision: 1, address: 'Dirección' }, () => {}];
          return [initial, () => {}];
        },
      },
    };
    const load = fixture(overrides);
    const { LocationPublicWeb } = load(
      path.resolve('src/features/shop-location/presentation/location.web.tsx'),
    );
    const html = renderToStaticMarkup(
      React.createElement(LocationPublicWeb, {
        gateway,
        shop: 'shop',
        address: 'Dirección',
        fallback: React.createElement('p', null, 'UBICACIÓN NO REGISTRADA'),
      }),
    );
    if (point) {
      assert.match(html, /Ver en el mapa/);
      assert.match(html, /-12/);
      assert.doesNotMatch(html, /UBICACIÓN NO REGISTRADA/);
    } else assert.match(html, /UBICACIÓN NO REGISTRADA/);
  }
});
test('location tabs and scope integrate without adding maps to catalog or explore', () => {
  const source = fs.readFileSync(
    'src/features/barbershop-operation/presentation/operation-screen.tsx',
    'utf8',
  );
  assert.ok(
    source.indexOf("path: 'gallery'") < source.indexOf("path: 'location'"),
  );
  assert.match(source, /Mapa y ubicación/);
  const detail = fs.readFileSync(
    'src/features/reservations/presentation/shop-detail.web.tsx',
    'utf8',
  );
  assert.match(detail, /location.render/);
  assert.match(detail, /Card title="Ubicación"/);
  assert.doesNotMatch(
    fs.readFileSync(
      'src/features/reservations/presentation/shop-card.web.tsx',
      'utf8',
    ),
    /LocationMap/,
  );
});
test('expanded map closes through Escape and outside click and restores focus', async () => {
  for (const action of ['escape', 'outside', 'close']) {
    let refs = 0,
      closed = 0,
      focused = 0;
    const gateway = {
      scope: () => 'a',
      read: async () => ({
        point: { latitude: 1, longitude: 2 },
        revision: 1,
        address: 'Dirección',
      }),
    };
    const hooks = {
      ...React,
      useState: (initial) => [
        initial === null
          ? {
              point: { latitude: 1, longitude: 2 },
              revision: 1,
              address: 'Dirección',
            }
          : false,
        () => {},
      ],
      useEffect: () => {},
      useRef: () => {
        refs++;
        return {
          current:
            refs === 1
              ? {
                  close() {
                    closed++;
                  },
                }
              : refs === 2
                ? {
                    focus() {
                      focused++;
                    },
                  }
                : null,
        };
      },
    };
    let stateCall = 0;
    hooks.useState = (initial) => {
      stateCall++;
      return [
        stateCall === 1
          ? {
              point: { latitude: 1, longitude: 2 },
              revision: 1,
              address: 'Dirección',
            }
          : stateCall === 4
            ? true
            : false,
        () => {},
      ];
    };
    const load = fixture({
      react: hooks,
      './map.web': { LocationMap: () => null },
    });
    const { LocationPublicWeb } = load(
      path.resolve('src/features/shop-location/presentation/location.web.tsx'),
    );
    const tree = LocationPublicWeb({
      gateway,
      shop: 's',
      address: 'Dirección',
      fallback: null,
    });
    const modal = tree.props.children.find((child) => child?.type === 'dialog');
    assert.ok(modal);
    if (action === 'escape') {
      let prevented = false;
      modal.props.onCancel({
        preventDefault() {
          prevented = true;
        },
      });
      assert.equal(prevented, true);
    } else if (action === 'outside') {
      const target = {
        getBoundingClientRect: () => ({
          left: 10,
          right: 100,
          top: 10,
          bottom: 100,
        }),
      };
      modal.props.onClick({
        target,
        currentTarget: target,
        clientX: 0,
        clientY: 0,
      });
    } else modal.props.children[0].props.children[1].props.onClick();
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(closed, 1);
    assert.equal(focused, 1);
    const html = renderToStaticMarkup(modal);
    assert.match(html, /Cómo llegar/);
    assert.match(html, /destination=1%2C2/);
    assert.doesNotMatch(html, /origin=/);
  }
});
test('map controls and attributions are isolated from modal action styles', () => {
  const load = fixture({ './map.web': { LocationMap: () => null } });
  const { locationStyles } = load(
    path.resolve('src/features/shop-location/presentation/location.web.tsx'),
  );
  assert.doesNotMatch(
    locationStyles,
    /\.bx-map-modal a\{|\.bx-map-modal button\{/,
  );
  assert.match(locationStyles, /\.bx-map-modal>footer>a/);
  assert.match(
    locationStyles,
    /\.maplibregl-ctrl-group button\{[^}]*padding:0/,
  );
  assert.match(locationStyles, /\.maplibregl-ctrl-icon\{[^}]*height:100%/);
  assert.match(
    locationStyles,
    /\.maplibregl-ctrl-attrib a\{[^}]*background:none/,
  );
  assert.match(locationStyles, /\.bx-location-preview\{height:86px/);
});
