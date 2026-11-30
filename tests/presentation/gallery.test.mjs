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

function editorFixture() {
  const values = [],
    refs = [];
  let si = 0,
    ri = 0,
    saved = 0,
    refreshes = [],
    settle,
    reject;
  const calls = [];
  const images = ['a', 'b', 'c'].map((imageId) => ({
    imageId,
    width: 800,
    height: 600,
  }));
  const config = { revision: '0', photo: 'ready', images };
  const app = {
    isPending: () => false,
    change: (revision, change) => {
      calls.push({ revision, change });
      return new Promise((resolve, fail) => {
        settle = resolve;
        reject = fail;
      });
    },
  };
  const load = fixture({
    react: {
      ...React,
      useMemo: (fn) => fn(),
      useEffect() {},
      useLayoutEffect() {},
      useState(initial) {
        const i = si++;
        if (!(i in values))
          values[i] = typeof initial === 'function' ? initial() : initial;
        return [
          values[i],
          (next) => {
            values[i] = typeof next === 'function' ? next(values[i]) : next;
          },
        ];
      },
      useRef(initial) {
        const i = ri++;
        return (refs[i] ??= { current: initial });
      },
    },
    '../application/gallery': {
      createGallery: () => app,
      galleryMove: (ids, from, to) => {
        const next = [...ids];
        next.splice(to, 0, ...next.splice(from, 1));
        return next;
      },
    },
    './gallery-images.web': {
      useGalleryImages: (_g, _s, _c, refresh) => {
        refreshes.push(refresh);
        return {
          phase: 'ready',
          config,
          urls: { a: 'blob:a', b: 'blob:b', c: 'blob:c' },
          failed: [],
        };
      },
    },
  });
  const { GalleryEditorWeb } = load(
    path.resolve(
      'src/features/image-assets/presentation/gallery-editor.web.tsx',
    ),
  );
  function nodes(node) {
    return React.isValidElement(node)
      ? [node, ...React.Children.toArray(node.props.children).flatMap(nodes)]
      : [];
  }
  const render = () => {
    si = 0;
    ri = 0;
    return nodes(
      GalleryEditorWeb({
        gateway: {},
        shopId: 'shop',
        select: async () => {},
        onSaved: () => saved++,
      }),
    );
  };
  return {
    render,
    calls,
    images,
    resolve: (value) => settle(value),
    reject: (error) => reject(error),
    saved: () => saved,
    refreshes: () => refreshes,
    cards: (nodes) => nodes.filter((n) => n.type === 'article'),
  };
}

test('editor previews the drop destination, preserves thumbnails while saving and uses the returned revision', async () => {
  const f = editorFixture();
  let transfer = '';
  const dataTransfer = {
    setData: (_k, v) => {
      transfer = v;
    },
    getData: () => transfer,
  };
  let cards = f.cards(f.render());
  cards[0].props.onDragStart({
    dataTransfer,
    target: { tagName: 'IMG' },
    preventDefault() {},
  });
  cards[2].props.onDragOver({ dataTransfer, preventDefault() {} });
  cards = f.cards(f.render());
  assert.equal(cards[2].props['data-drop-target'], true);
  cards[2].props.onDrop({ dataTransfer, preventDefault() {} });
  cards = f.cards(f.render());
  assert.deepEqual(
    cards.map((n) => n.props['data-image-id']),
    ['b', 'c', 'a'],
  );
  assert.equal(f.calls.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(f.calls[0].change)), {
    kind: 'reorder',
    imageIds: ['b', 'c', 'a'],
  });
  assert.deepEqual(
    f
      .render()
      .filter((n) => n.type === 'img')
      .map((n) => n.props.src),
    ['blob:b', 'blob:c', 'blob:a'],
  );
  f.resolve({
    revision: '1',
    photo: 'ready',
    images: [f.images[1], f.images[2], f.images[0]],
  });
  await new Promise((resolve) => setImmediate(resolve));
  const after = f.render();
  assert.ok(
    f.refreshes().every((value) => value === 0),
    'reordering must not reload all images',
  );
  assert.equal(f.saved(), 1);
  after
    .find((n) => n.props['aria-label'] === 'Mover fotografía 1 después')
    .props.onClick();
  assert.equal(f.calls[1].revision, '1');
});

test('a rejected reorder restores the saved order without clearing images or announcing success', async () => {
  const f = editorFixture();
  f.render()
    .find((n) => n.props['aria-label'] === 'Mover fotografía 1 después')
    .props.onClick();
  assert.deepEqual(
    f.cards(f.render()).map((n) => n.props['data-image-id']),
    ['b', 'a', 'c'],
  );
  f.reject(new Error('network'));
  await new Promise((resolve) => setImmediate(resolve));
  const after = f.render();
  assert.deepEqual(
    f.cards(after).map((n) => n.props['data-image-id']),
    ['a', 'b', 'c'],
  );
  assert.equal(after.filter((n) => n.type === 'img').length, 3);
  assert.equal(f.saved(), 0);
  assert.match(
    renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        ...after.filter((n) => n.props.role === 'status'),
      ),
    ),
    /No se confirmó/,
  );
});

test('cancelled and foreign drags never save; rapid arrow presses cannot send overlapping reorders', async () => {
  const f = editorFixture();
  let transferred = '';
  const dataTransfer = {
    setData: (_key, value) => {
      transferred = value;
    },
    getData: () => transferred,
  };
  let cards = f.cards(f.render());
  cards[0].props.onDragStart({ dataTransfer, target: {}, preventDefault() {} });
  cards[2].props.onDragOver({ dataTransfer, preventDefault() {} });
  cards[0].props.onDragEnd();
  cards = f.cards(f.render());
  assert.ok(
    cards.every(
      (card) => !card.props['data-drop-target'] && !card.props['data-dragging'],
    ),
  );
  cards[2].props.onDrop({ dataTransfer, preventDefault() {} });
  assert.equal(f.calls.length, 0);
  cards[0].props.onDragStart({ dataTransfer, target: {}, preventDefault() {} });
  transferred = 'foreign-image';
  cards[2].props.onDrop({ dataTransfer, preventDefault() {} });
  assert.equal(f.calls.length, 0);
  const arrow = f
    .render()
    .find((n) => n.props['aria-label'] === 'Mover fotografía 1 después');
  arrow.props.onClick();
  arrow.props.onClick();
  assert.equal(f.calls.length, 1);
  f.resolve({
    revision: '1',
    photo: 'ready',
    images: [f.images[1], f.images[0], f.images[2]],
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(
    f.cards(f.render()).map((n) => n.props['data-image-id']),
    ['b', 'a', 'c'],
  );
});

test('gallery slot is strictly between professionals and reviews without replacing their layout', () => {
  const load = fixture(),
    { GalleryContext } = load(
      path.resolve('src/shared/ui/gallery-context.tsx'),
    );
  const { ShopDetailWeb } = load(
    path.resolve('src/features/reservations/presentation/shop-detail.web.tsx'),
  );
  const html = renderToStaticMarkup(
    React.createElement(
      GalleryContext.Provider,
      {
        value: {
          editor: null,
          render: (shop, name) =>
            React.createElement(
              'section',
              { 'data-gallery-shop': shop },
              'GALERIA_AUTORIZADA ' + name,
            ),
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
  assert.ok(
    html.indexOf('Barberos disponibles') < html.indexOf('GALERIA_AUTORIZADA'),
  );
  assert.ok(
    html.indexOf('GALERIA_AUTORIZADA') < html.indexOf('Reseñas de clientes'),
  );
  assert.match(html, /data-gallery-shop="shop"/);
});
test('gallery editor offers multiple selection and independent progress workflow without a cover editor', () => {
  const load = fixture(),
    { GalleryEditorWeb } = load(
      path.resolve(
        'src/features/image-assets/presentation/gallery-editor.web.tsx',
      ),
    );
  const html = renderToStaticMarkup(
    React.createElement(GalleryEditorWeb, {
      gateway: {
        identityScope: () => 'owner',
        read: async () => ({ state: 'absent', bytes: null }),
        control: async () => ({ revision: '0', photo: 'absent', images: [] }),
        upload: async () => {},
      },
      shopId: 'shop',
      select: async () => {},
      onSaved() {},
    }),
  );
  assert.match(html, /multiple=""/);
  assert.match(html, /Guardar seleccionadas/);
  assert.match(html, /Un archivo con error no elimina/);
  assert.match(html, /utiliza las flechas/);
  assert.doesNotMatch(
    html,
    /Guardar fotografía principal|profile-image|image-assets\/public/,
  );
});

function viewFixture(images, selected = null) {
  const effects = [],
    states = [0, selected, false, true],
    updates = new Map();
  let stateIndex = 0,
    refIndex = 0,
    focused = 0,
    closed = 0,
    opened = 0;
  const refs = [
    { scrollLeft: 0, dataset: {}, setPointerCapture() {}, scrollBy() {} },
    { getBoundingClientRect: () => ({ width: 440 }) },
    {
      open: false,
      showModal() {
        opened++;
      },
      close() {
        closed++;
      },
    },
    {
      isConnected: true,
      focus() {
        focused++;
      },
    },
    null,
  ];
  const react = {
    ...React,
    useState: (initial) => {
      const i = stateIndex++;
      let value = states[i] ?? initial;
      return [
        value,
        (next) => {
          value = typeof next === 'function' ? next(value) : next;
          updates.set(i, value);
        },
      ];
    },
    useRef: (initial) => ({
      current: refIndex < refs.length ? refs[refIndex++] : initial,
    }),
    useEffect: (fn) => effects.push(fn),
  };
  const urls = Object.fromEntries(
    images.map((image) => [image.imageId, 'blob:' + image.imageId]),
  );
  const load = fixture({
    react: react,
    './gallery-images.web': {
      useGalleryImages: () => ({
        phase: 'ready',
        config: { revision: '0', images },
        urls,
        failed: [],
      }),
    },
  });
  const { GalleryViewWeb } = load(
    path.resolve('src/features/image-assets/presentation/gallery-view.web.tsx'),
  );
  const tree = GalleryViewWeb({
    gateway: {},
    shopId: 'shop',
    name: 'Sintética',
  });
  function nodes(node, predicate) {
    if (!React.isValidElement(node)) return [];
    return [
      ...(predicate(node) ? [node] : []),
      ...React.Children.toArray(node.props.children).flatMap((child) =>
        nodes(child, predicate),
      ),
    ];
  }
  return {
    tree,
    effects,
    updates,
    nodes,
    counts: () => ({ focused, closed, opened }),
  };
}
test('empty gallery occupies no card; a single photo has no carousel navigation', () => {
  assert.equal(viewFixture([]).tree, null);
  const { tree } = viewFixture([{ imageId: 'a', width: 800, height: 1200 }]);
  const html = renderToStaticMarkup(tree);
  assert.equal((html.match(/Ampliar fotografía/g) || []).length, 1);
  assert.doesNotMatch(html, /Pausar desplazamiento automático/);
});

test('reduced motion prevents requesting an automatic animation frame', () => {
  const model = viewFixture([
    { imageId: 'a', width: 800, height: 1200 },
    { imageId: 'b', width: 1200, height: 600 },
  ]);
  assert.equal(model.effects[2](), undefined);
});
test('lightbox requests native modal focus containment, keyboard navigation, Escape cancellation and focus restoration', async () => {
  const model = viewFixture(
    [
      { imageId: 'a', width: 800, height: 1200 },
      { imageId: 'b', width: 1200, height: 600 },
    ],
    0,
  );
  const dialog = model.nodes(model.tree, (node) => node.type === 'dialog')[0];
  assert.equal(String(dialog.props['aria-modal']), 'true');
  model.effects[3]();
  assert.equal(model.counts().opened, 1);
  let prevented = 0;
  dialog.props.onKeyDown({
    key: 'ArrowRight',
    preventDefault() {
      prevented++;
    },
  });
  assert.equal(model.updates.get(1), 1);
  assert.equal(prevented, 1);
  dialog.props.onCancel({
    preventDefault() {
      prevented++;
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(model.counts().closed, 1);
  assert.equal(model.counts().focused, 1);
  assert.equal(model.updates.get(1), null);
});
test('gallery supports mouse drag both ways, releases cleanly and preserves ordinary photo clicks', () => {
  const model = viewFixture([
    { imageId: 'a', width: 800, height: 600 },
    { imageId: 'b', width: 800, height: 600 },
  ]);
  const strip = model.nodes(
    model.tree,
    (n) => n.props.className === 'bx-gallery-strip',
  )[0];
  const element = strip.props.ref.current;
  const event = (x) => ({
    button: 0,
    pointerType: 'mouse',
    pointerId: 1,
    clientX: x,
    currentTarget: element,
    preventDefault() {},
  });
  element.scrollLeft = 100;
  strip.props.onPointerDown(event(100));
  strip.props.onPointerMove(event(20));
  assert.equal(element.scrollLeft, 180);
  assert.equal(element.dataset.dragging, 'true');
  strip.props.onPointerUp();
  assert.equal(element.dataset.dragging, undefined);
  let blocked = 0;
  strip.props.onClickCapture({
    detail: 1,
    preventDefault() {
      blocked++;
    },
    stopPropagation() {
      blocked++;
    },
  });
  assert.equal(blocked, 2);
  assert.equal(model.updates.has(1), false);
  strip.props.onPointerDown(event(100));
  strip.props.onPointerMove(event(180));
  assert.equal(element.scrollLeft, 100);
  strip.props.onPointerCancel();
  strip.props.onPointerDown(event(100));
  strip.props.onPointerUp();
  strip.props.onClickCapture({
    detail: 1,
    preventDefault() {
      throw Error('ORDINARY_CLICK_BLOCKED');
    },
    stopPropagation() {},
  });
  const photo = model.nodes(
    model.tree,
    (n) => n.props.className === 'bx-gallery-photo',
  )[0];
  photo.props.onClick({ currentTarget: {} });
  assert.equal(model.updates.get(1), 0);
  const styles = fs.readFileSync(
    'src/features/image-assets/presentation/gallery-styles.web.ts',
    'utf8',
  );
  assert.match(styles, /scrollbar-width:none/);
  assert.match(styles, /::-webkit-scrollbar\{display:none/);
});
