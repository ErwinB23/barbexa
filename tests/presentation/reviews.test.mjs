import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { detail } from '../integration/booking/booking-payload-fixture.mjs';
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

const shop = '11111111-1111-4111-8111-111111111111';
const empty = {
  barbershopId: shop,
  count: 0,
  average: null,
  items: [],
  own: null,
  canReview: true,
  nextCursor: null,
};
function app(patch = {}) {
  const view = {
    phase: 'ready',
    data: empty,
    rating: 0,
    comment: '',
    saving: false,
    moreBusy: false,
    uncertain: false,
    dirty: false,
    error: '',
    notice: '',
    ...patch,
  };
  return {
    getSnapshot: () => view,
    subscribe: () => () => {},
    read: async () => {},
    more: async () => {},
    save: async () => {},
    edit() {},
  };
}
test('review card retains honest empty state and offers five accessible native rating choices', () => {
  const load = fixture();
  const { ReviewsContent } = load(
    path.resolve('src/features/reviews/presentation/reviews.web.tsx'),
  );
  const html = renderToStaticMarkup(
    React.createElement(ReviewsContent, { app: app(), shop }),
  );
  assert.match(html, /Todavía no hay reseñas/);
  assert.equal((html.match(/type="radio"/g) || []).length, 5);
  assert.match(html, /aria-label="1 estrella"/);
  assert.match(html, /aria-label="5 estrellas"/);
  assert.match(html, /Publicar reseña/);
  assert.match(html, /maxLength="1000"|maxlength="1000"/);
  assert.doesNotMatch(html, /NaN/);
});
test('published reviews show actual aggregate, date, own identity and escaped plain text', () => {
  const load = fixture();
  const { ReviewsContent } = load(
    path.resolve('src/features/reviews/presentation/reviews.web.tsx'),
  );
  const data = {
    ...empty,
    count: 2,
    average: 4,
    own: { rating: 5, comment: 'Bien', revision: 1 },
    items: [
      {
        id: shop,
        rating: 5,
        comment: '<img src=x onerror=alert(1)>',
        author: 'Cliente E.',
        mine: true,
        updatedAt: '2026-11-29T12:00:00Z',
      },
    ],
  };
  const html = renderToStaticMarkup(
    React.createElement(ReviewsContent, {
      app: app({ data, rating: 5, comment: 'Bien' }),
      shop,
    }),
  );
  assert.match(html, /2 reseñas de clientes/);
  assert.match(html, /4 de 5 estrellas/);
  assert.match(html, /Tu reseña/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img src="?x/);
  assert.match(html, /Actualiza tu reseña/);
});
test('review feedback distinguishes loading, retry, no eligibility and uncertain commit', () => {
  const load = fixture();
  const { ReviewsContent } = load(
    path.resolve('src/features/reviews/presentation/reviews.web.tsx'),
  );
  const render = (patch) =>
    renderToStaticMarkup(
      React.createElement(ReviewsContent, { app: app(patch), shop }),
    );
  assert.match(render({ phase: 'loading' }), /Consultando reseñas/);
  assert.match(render({ phase: 'error' }), /Reintentar reseñas/);
  const blocked = render({ data: { ...empty, canReview: false } });
  assert.match(blocked, /atención completada/);
  assert.doesNotMatch(blocked, /<form/);
  const uncertain = render({
    uncertain: true,
    error: 'DEPENDENCY_UNAVAILABLE',
  });
  assert.match(uncertain, /Reintentar publicación/);
  assert.match(uncertain, /role="alert"/);
  assert.match(uncertain, /<textarea[^>]*disabled/);
});
test('reviews replace only the existing card content and keep booking and gallery intact', () => {
  const load = fixture();
  const { ShopReviewsContext } = load(
    path.resolve('src/shared/ui/shop-reviews-context.tsx'),
  );
  const { ShopDetailWeb } = load(
    path.resolve('src/features/reservations/presentation/shop-detail.web.tsx'),
  );
  const html = renderToStaticMarkup(
    React.createElement(
      ShopReviewsContext.Provider,
      {
        value: {
          render: () => React.createElement('p', null, 'ACTUAL-REVIEWS'),
        },
      },
      React.createElement(ShopDetailWeb, {
        offer: {
          barbershopId: shop,
          name: 'Sintética',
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
  assert.equal((html.match(/Reseñas de clientes/g) || []).length, 1);
  assert.match(html, /ACTUAL-REVIEWS/);
  assert.match(html, /Reservar en esta barbería/);
  assert.match(html, /id="bx-shop-reviews"/);
});
test('own completed appointments offer a review link, pending or cancelled appointments do not', () => {
  const load = fixture({
    './care-control': {
      CareControl: ({ initialView, renderActions }) =>
        renderActions(initialView),
    },
    './reschedule-control': { RescheduleControl: () => null },
    './cancellation-control': { CancellationControl: () => null },
    './client-reschedule-form.web': { ClientRescheduleForm: () => null },
    './client-yape-payment.web': { ClientYapePayment: () => null },
  });
  const { ShopReviewsContext } = load(
    path.resolve('src/shared/ui/shop-reviews-context.tsx'),
  );
  const { MyReservationsWebContent } = load(
    path.resolve(
      'src/features/reservations/presentation/my-reservations.web.tsx',
    ),
  );
  for (const attendance of ['completed', 'confirmed', 'no-show']) {
    const html = renderToStaticMarkup(
      React.createElement(
        ShopReviewsContext.Provider,
        {
          value: {
            invite: () =>
              React.createElement(
                'a',
                { href: '/account?view=shop' },
                'Valorar esta barbería',
              ),
          },
        },
        React.createElement(MyReservationsWebContent, {
          state: { own: [detail], ownPhase: 'ready' },
          application: {},
          onBook() {},
          care: { [detail.id]: { attendance } },
          careReady: true,
          now: Date.parse('2026-11-29T12:00:00Z'),
          selectedId: detail.id,
          onSelect() {},
        }),
      ),
    );
    assert.equal(
      html.includes('Valorar esta barbería'),
      attendance === 'completed',
    );
  }
});
