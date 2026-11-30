import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
test('official local MapLibre CSS matches the pinned package and retains its license', () => {
  const hash = (file) =>
    createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  assert.equal(
    hash('public/vendor/maplibre-gl-6.20.0.css'),
    hash('node_modules/maplibre-gl/dist/maplibre-gl.css'),
  );
  assert.match(
    fs.readFileSync('public/vendor/maplibre-gl-6.20.0.LICENSE.txt', 'utf8'),
    /Redistribution/,
  );
});
function module(file, imports = {}, globals = {}) {
  const target = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, globals)(
    (name) => imports[name],
    target,
    target.exports,
  );
  return target.exports;
}
test('map adapter uses Liberty, exact marker and disposes every map/marker/observer across reopen', async () => {
  const created = [],
    markers = [],
    observers = [];
  class FakeMap {
    events = {};
    constructor(options) {
      this.options = options;
      created.push(this);
    }
    controls = [];
    addControl(control) {
      this.controls.push(control);
    }
    setStyle(style) {
      this.style = style;
    }
    on(name, fn) {
      this.events[name] = fn;
    }
    jumpTo(p) {
      this.center = p.center;
    }
    getZoom() {
      return 14;
    }
    resize() {
      this.resized = true;
    }
    remove() {
      this.removed = true;
    }
  }
  class Marker {
    constructor(options) {
      this.options = options;
      markers.push(this);
    }
    setLngLat(p) {
      this.p = p;
      return this;
    }
    addTo() {
      return this;
    }
    on(_name, fn) {
      this.drag = fn;
    }
    getLngLat() {
      return { lng: 2, lat: 1 };
    }
    remove() {
      this.removed = true;
    }
  }
  const lib = {
    setWorkerUrl(url) {
      assert.equal(url, '/vendor/maplibre-gl-worker-6.20.0.mjs');
    },
    Map: FakeMap,
    Marker,
    AttributionControl: class {
      constructor(options) {
        this.options = options;
      }
    },
    NavigationControl: class {},
  };
  class ResizeObserver {
    constructor(fn) {
      this.fn = fn;
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.closed = true;
    }
  }
  const { mapProvider } = module(
    'src/features/shop-location/infrastructure/map-provider.web.ts',
  );
  assert.equal(
    mapProvider.style,
    'https://tiles.openfreemap.org/styles/liberty',
  );
  assert.equal(
    mapProvider.fallbackStyle,
    'https://tiles.openfreemap.org/styles/bright',
  );
  const { mountMap } = module(
    'src/features/shop-location/infrastructure/maplibre.web.ts',
    { 'maplibre-gl': lib, './map-provider.web': { mapProvider } },
    { ResizeObserver },
  );
  let selected;
  for (let i = 0; i < 3; i++) {
    const map = await mountMap(
      {},
      {
        point: { latitude: 1, longitude: 2 },
        interactive: true,
        select: (p) => (selected = p),
        ready() {},
        error() {},
      },
    );
    assert.deepEqual([...created[i].options.center], [2, 1]);
    assert.equal(created[i].controls[0].options.customAttribution, undefined);
    assert.equal(created[i].controls[0].options.compact, true);
    created[i].events.error();
    assert.equal(created[i].style, mapProvider.fallbackStyle);
    created[i].events.load();
    assert.equal(markers[i].options.draggable, true);
    markers[i].drag();
    assert.equal(selected.latitude, 1);
    created[i].events.click({ lngLat: { lat: 4, lng: 5 } });
    assert.equal(selected.longitude, 5);
    map.update(null);
    assert.equal(markers[i].removed, true);
    map.remove();
    map.remove();
    assert.equal(created[i].removed, true);
    assert.equal(observers[i].closed, true);
  }
  const count = markers.length,
    blank = await mountMap(
      {},
      { point: null, interactive: false, ready() {}, error() {} },
    );
  assert.equal(markers.length, count);
  blank.remove();
});
test('geolocation is requested only by locate, distinguishes denial and validates coordinates', async () => {
  const { coordinates, LocationError } = module(
    'src/features/shop-location/domain/location.ts',
  );
  let calls = 0;
  const navigator = {
    geolocation: {
      getCurrentPosition(resolve) {
        calls++;
        resolve({ coords: { latitude: 0, longitude: 0 } });
      },
    },
  };
  const { browserGeolocation } = module(
    'src/features/shop-location/infrastructure/geolocation.web.ts',
    { '../domain/location': { coordinates, LocationError } },
    { navigator },
  );
  assert.equal(calls, 0);
  assert.equal((await browserGeolocation.locate()).latitude, 0);
  assert.equal(calls, 1);
  navigator.geolocation.getCurrentPosition = (_resolve, reject) =>
    reject({ code: 1 });
  await assert.rejects(browserGeolocation.locate(), /GEO_DENIED/);
  navigator.geolocation.getCurrentPosition = (_resolve, reject) =>
    reject({ code: 2 });
  await assert.rejects(browserGeolocation.locate(), /GEO_UNAVAILABLE/);
  navigator.geolocation.getCurrentPosition = (resolve) =>
    resolve({ coords: { latitude: 91, longitude: 0 } });
  await assert.rejects(browserGeolocation.locate(), /GEO_UNAVAILABLE/);
  navigator.geolocation = null;
  await assert.rejects(browserGeolocation.locate(), /GEO_UNAVAILABLE/);
});
test('official worker is copied without alterations', () => {
  assert.equal(
    createHash('sha256')
      .update(fs.readFileSync('public/vendor/maplibre-gl-worker-6.20.0.mjs'))
      .digest('hex'),
    createHash('sha256')
      .update(
        fs.readFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'),
      )
      .digest('hex'),
  );
});
