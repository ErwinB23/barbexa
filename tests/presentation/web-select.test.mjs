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
    fs.readFileSync('src/shared/ui/web-select.tsx', 'utf8'),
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
  return module.exports;
}
const children = [
  React.createElement('option', { key: 'blank', value: '' }, 'Elegir'),
  React.createElement('option', { key: 'zero', value: 0 }, '00:00'),
  React.createElement(
    'option',
    { key: 'full', value: 1440, disabled: true },
    '24:00',
  ),
];
test('shared selector preserves numeric/empty values, implicit categories, disabled options and grouped labels', () => {
  const { selectOptions, WebSelect } = load();
  const result = selectOptions([
    null,
    ...children,
    React.createElement('option', { key: 'implicit' }, 'Corte de cabello'),
    React.createElement(
      'optgroup',
      { key: 'g', disabled: true },
      React.createElement('option', { value: 'x' }, 'Oculto'),
    ),
  ]);
  assert.deepEqual(
    JSON.parse(JSON.stringify(result)).map((x) => [x.value, x.disabled]),
    [
      ['', false],
      ['0', false],
      ['1440', true],
      ['Corte de cabello', false],
      ['x', true],
    ],
  );
  const html = renderToStaticMarkup(
    React.createElement(
      WebSelect,
      {
        value: 0,
        id: 'hora',
        name: 'hora',
        disabled: true,
        'aria-label': 'Inicio',
      },
      children,
    ),
  );
  assert.match(html, /aria-haspopup="listbox"/);
  assert.match(html, /00:00/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /name="hora"/);
  assert.match(html, /disabled=""/);
});
test('portal options dispatch the original change event, restore focus, support keyboard and close', () => {
  let state = 0,
    ref = 0,
    open = true,
    changed = '',
    focused = -1,
    handler;
  const doc = { body: {}, activeElement: null };
  const options = [
    {
      textContent: 'Elegir',
      focus() {
        focused = 0;
        doc.activeElement = this;
      },
    },
    {
      textContent: '00:00',
      focus() {
        focused = 1;
        doc.activeElement = this;
      },
    },
  ];
  const native = {
    value: '',
    dispatchEvent(event) {
      assert.equal(event.type, 'change');
      handler({ target: this, currentTarget: this });
    },
  };
  const trigger = {
      focus() {
        focused = 9;
      },
    },
    popup = { querySelectorAll: () => options };
  const react = {
    ...React,
    useId: () => 'test-select',
    useEffect: () => {},
    useRef: (initial) => ({
      current:
        [native, trigger, popup, { text: '', time: 0 }][ref++] ?? initial,
    }),
    useState: (initial) => {
      state++;
      return state === 1
        ? [
            true,
            (v) => {
              open = v;
            },
          ]
        : state === 2
          ? [{ top: 10, left: 10, width: 200, maxHeight: 200 }, () => {}]
          : [initial, () => {}];
    },
  };
  const { WebSelect } = load(react, { document: doc, Event });
  const tree = WebSelect({
    value: '',
    onChange: (e) => (changed = e.target.value),
    children,
  });
  const nodes = tree.props.children;
  handler = nodes[1].props.onChange;
  const list = nodes[3];
  assert.equal(list.props.role, 'listbox');
  assert.equal(list.props.children[2].props.disabled, true);
  list.props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
  assert.equal(focused, 0);
  list.props.onKeyDown({ key: 'End', preventDefault() {} });
  assert.equal(focused, 1);
  list.props.children[1].props.onClick();
  assert.equal(changed, '0');
  assert.equal(open, false);
  assert.equal(focused, 9);
  list.props.onKeyDown({
    key: 'Escape',
    preventDefault() {},
    stopPropagation() {},
  });
  assert.equal(open, false);
});
test('all existing Web selects use the shared renderer, with native form select confined to the renderer', () => {
  const walk = (dir) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .flatMap((e) =>
        e.isDirectory()
          ? walk(dir + '/' + e.name)
          : e.name.endsWith('.tsx')
            ? [dir + '/' + e.name]
            : [],
      );
  const files = walk('src');
  assert.deepEqual(
    files.filter((f) => /<select\b/.test(fs.readFileSync(f, 'utf8'))),
    ['src/shared/ui/web-select.tsx'],
  );
  assert.ok(
    files.filter((f) => /<WebSelect\b/.test(fs.readFileSync(f, 'utf8')))
      .length >= 8,
  );
});
