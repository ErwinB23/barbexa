import { UiIcon } from '../helpers/ui-icons.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
function load(react = React, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync('src/shared/ui/web-date-input.tsx', 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, globals)(
    (name) =>
      name === 'react'
        ? react
        : name === 'react-dom'
          ? { createPortal: (element) => element }
          : name === './ui-icon.web'
            ? { UiIcon }
            : require(name),
    module,
    module.exports,
  );
  return module.exports.WebDateInput;
}
function nodes(element) {
  if (!React.isValidElement(element)) return [];
  return [
    element,
    ...React.Children.toArray(element.props.children).flatMap(nodes),
  ];
}
test('date field retains native validation, form data and disabled state with a compact dialog trigger', () => {
  const Control = load();
  const html = renderToStaticMarkup(
    React.createElement(Control, {
      id: 'day',
      name: 'day',
      value: '2026-11-29',
      min: '2026-11-29',
      max: '2026-12-31',
      required: true,
      disabled: true,
      'aria-label': 'Fecha de cierre',
    }),
  );
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /29\/11\/2026/);
  assert.match(html, /min="2026-11-29"/);
  assert.match(html, /max="2026-12-31"/);
  assert.match(html, /name="day"/);
  assert.match(html, /required=""/);
  assert.match(html, /disabled=""/);
  assert.doesNotMatch(html, /role="dialog"/);
});
test('calendar bounds, date selection, original change handler and Escape remain operable without native pickers', () => {
  let state = 0,
    ref = 0,
    open = true,
    restored = 0,
    changed = '',
    received;
  class Input {
    set value(value) {
      this.selected = value;
    }
  }
  const native = new Input();
  native.dispatchEvent = (event) => {
    received = event;
  };
  const Control = load(
    {
      ...React,
      useRef: () => ({
        current: [
          native,
          {
            focus() {
              restored++;
            },
          },
          {},
        ][ref++],
      }),
      useState: (initial) => {
        const index = state++;
        return [
          index === 0 ? true : index === 1 ? '2026-11' : { top: 20, left: 10 },
          index === 0
            ? (value) => {
                open = value;
              }
            : () => {},
        ];
      },
      useEffect() {},
      useId: () => 'date-dialog',
    },
    { document: { body: {} }, HTMLInputElement: Input, Event },
  );
  const tree = Control({
    value: '2026-11-29',
    min: '2026-11-20',
    max: '2026-11-30',
    required: true,
    onChange: (e) => {
      changed = e.target.value;
    },
  });
  const all = nodes(tree);
  assert.equal(
    all.find((n) => n.props['aria-label'] === '2026-11-19').props.disabled,
    true,
  );
  assert.equal(
    all.find((n) => n.props['aria-label'] === '2026-11-29').props[
      'aria-pressed'
    ],
    true,
  );
  assert.equal(
    all.find((n) => n.props['aria-label'] === 'Mes anterior').props.disabled,
    true,
  );
  assert.equal(
    all.find((n) => n.props['aria-label'] === 'Mes siguiente').props.disabled,
    true,
  );
  all.find((n) => n.props['aria-label'] === '2026-11-30').props.onClick();
  assert.equal(native.selected, '2026-11-30');
  assert.equal(received.type, 'input');
  assert.equal(received.bubbles, true);
  assert.equal(open, false);
  all
    .find((n) => n.type === 'input')
    .props.onChange({ target: { value: native.selected } });
  assert.equal(changed, '2026-11-30');
  all
    .find((n) => n.props.role === 'dialog')
    .props.onKeyDown({
      key: 'Escape',
      preventDefault() {},
      target: { dataset: {} },
    });
  assert.equal(restored, 2);
  assert.equal(
    all.some((n) => n.type === 'button' && n.props.children === 'Borrar'),
    false,
  );
});

test('calendar uses the available space on its chosen side of a scrolled field', () => {
  for (const [width, height, top, bottom] of [
    [768, 900, 470, 514],
    [320, 568, 380, 424],
    [390, 568, 100, 144],
  ]) {
    let state = 0,
      ref = 0,
      position;
    const effects = [];
    const trigger = {
      getBoundingClientRect: () => ({ top, bottom, left: 100 }),
    };
    const Control = load(
      {
        ...React,
        useRef: () => ({ current: [{}, trigger, {}, null][ref++] }),
        useState: () => {
          const i = state++;
          return [
            i === 0 ? true : i === 1 ? '2026-11' : null,
            i === 2
              ? (value) => {
                  position = value;
                }
              : () => {},
          ];
        },
        useEffect: (callback) => effects.push(callback),
        useId: () => 'position-test',
      },
      {
        window: {
          innerWidth: width,
          innerHeight: height,
          addEventListener() {},
          removeEventListener() {},
        },
        document: { addEventListener() {}, removeEventListener() {} },
        getComputedStyle: () => ({ fontFamily: 'Outfit' }),
      },
    );
    Control({ value: '2026-11-29' });
    const cleanup = effects[0]();
    const offset = position.top ?? position.bottom;
    assert.ok(offset >= 0);
    assert.ok(
      offset + position.maxHeight <= height - 10,
      'The popup must not allocate height from the opposite side of the field',
    );
    cleanup();
  }
});
