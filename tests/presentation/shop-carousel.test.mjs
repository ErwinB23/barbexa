import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
function fixture(react = React) {
  let callback,
    hidden = false,
    cancelled = 0;
  const module = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync('src/shared/ui/shop-carousel.web.tsx', 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, {
    requestAnimationFrame: (fn) => {
      callback = fn;
      return 1;
    },
    cancelAnimationFrame: () => cancelled++,
    document: {
      get hidden() {
        return hidden;
      },
    },
  })(
    (name) => (name === 'react' ? react : require(name)),
    module,
    module.exports,
  );
  return {
    ...module.exports,
    tick: (time) => callback(time),
    hide: (v) => (hidden = v),
    cancelled: () => cancelled,
  };
}
test('carousel moves slowly toward subsequent shops and reverses smoothly without duplicating cards', () => {
  const f = fixture(),
    element = { scrollLeft: 0, clientWidth: 900, scrollWidth: 1200 };
  let paused = false;
  const stop = f.animateShopCarousel(element, () => paused);
  f.tick(100);
  f.tick(150);
  assert.ok(Math.abs(element.scrollLeft - 0.9) < 0.000001);
  paused = true;
  f.tick(200);
  assert.ok(Math.abs(element.scrollLeft - 0.9) < 0.000001);
  paused = false;
  f.hide(true);
  f.tick(250);
  assert.ok(Math.abs(element.scrollLeft - 0.9) < 0.000001);
  f.hide(false);
  for (let i = 300; i < 20000; i += 50) f.tick(i);
  assert.ok(element.scrollLeft >= 0 && element.scrollLeft <= 300);
  assert.ok(element.scrollLeft < 300);
  stop();
  assert.equal(f.cancelled(), 1);
});
test('three or fewer cards retain their grid, more than three use one accessible row with no duplicated content', () => {
  const { ShopCarouselWeb } = fixture();
  for (const count of [2, 3, 4]) {
    const html = renderToStaticMarkup(
      React.createElement(
        ShopCarouselWeb,
        { label: 'Barberías' },
        Array.from({ length: count }, (_, i) =>
          React.createElement(
            'article',
            { className: 'bx-shop-card', key: i },
            'Barbería ' + i,
          ),
        ),
      ),
    );
    assert.equal(
      html.includes('class="bx-shop-grid bx-shop-carousel"'),
      count > 3,
    );
    assert.equal((html.match(/<article/g) || []).length, count);
    assert.match(html, /aria-label="Barberías"/);
  }
});
test('mouse dragging moves both ways, captures after threshold and prevents accidental navigation', () => {
  const element = { scrollLeft: 100, dataset: {}, setPointerCapture() {} };
  let refs = 0;
  const f = fixture({
    ...React,
    useEffect: () => {},
    useRef: (value) => ({ current: refs++ === 0 ? element : value }),
  });
  const tree = f.ShopCarouselWeb({
    children: [1, 2, 3, 4],
    label: 'Barberías',
  });
  const props = tree.props.children[1].props;
  const event = (x) => ({
    button: 0,
    pointerType: 'mouse',
    pointerId: 1,
    clientX: x,
    currentTarget: element,
    preventDefault() {},
  });
  props.onPointerDown(event(100));
  props.onPointerMove(event(97));
  assert.equal(element.scrollLeft, 100);
  props.onPointerMove(event(20));
  assert.equal(element.scrollLeft, 180);
  assert.equal(element.dataset.dragging, 'true');
  props.onPointerUp();
  assert.equal(element.dataset.dragging, undefined);
  let blocked = 0;
  props.onClickCapture({
    detail: 1,
    preventDefault() {
      blocked++;
    },
    stopPropagation() {
      blocked++;
    },
  });
  assert.equal(blocked, 2);
  props.onClickCapture({
    detail: 0,
    preventDefault() {
      throw Error('KEYBOARD_BLOCKED');
    },
    stopPropagation() {},
  });
  props.onPointerDown(event(100));
  props.onPointerMove(event(200));
  assert.equal(element.scrollLeft, 80);
  props.onPointerCancel();
  props.onPointerDown(event(100));
  props.onPointerUp();
  props.onClickCapture({
    detail: 1,
    preventDefault() {
      throw Error('ORDINARY_CLICK_BLOCKED');
    },
    stopPropagation() {},
  });
});
test('automatic motion resumes from the manual position without snapping back', () => {
  const f = fixture(),
    element = { scrollLeft: 0, clientWidth: 300, scrollWidth: 1000 };
  let pressed = false;
  const stop = f.animateShopCarousel(element, () => pressed);
  f.tick(100);
  f.tick(150);
  pressed = true;
  element.scrollLeft = 400;
  f.tick(200);
  pressed = false;
  f.tick(250);
  assert.ok(element.scrollLeft > 400 && element.scrollLeft < 402);
  element.scrollLeft = 200;
  f.tick(300);
  assert.ok(element.scrollLeft > 200 && element.scrollLeft < 202);
  stop();
});
