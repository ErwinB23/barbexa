import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { createRequire } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
test('shared Lucide icons have consistent stroke, dimensions and decorative accessibility', () => {
  const module = { exports: {} };
  const source = fs.readFileSync('src/shared/ui/ui-icon.web.tsx', 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`)(
    require,
    module,
    module.exports,
  );
  for (const name of module.exports.uiIconNames) {
    const html = renderToStaticMarkup(
      React.createElement(module.exports.UiIcon, { name }),
    );
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /focusable="false"/);
    assert.match(html, /stroke-width="1.8"/);
    assert.match(html, /width="20"/);
    assert.match(html, /height="20"/);
    assert.match(html, /class="lucide /);
  }
  const html = renderToStaticMarkup(
    React.createElement(module.exports.UiIcon, {
      name: 'heart',
      size: 18,
      className: 'custom',
      fill: 'currentColor',
    }),
  );
  assert.match(html, /width="18"/);
  assert.match(html, /custom/);
  assert.match(html, /fill="currentColor"/);
});
