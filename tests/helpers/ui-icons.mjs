import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const module = { exports: {} };
const code = ts.transpileModule(
  fs.readFileSync('src/shared/ui/ui-icon.web.tsx', 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
).outputText;
vm.runInThisContext(`(function(require,module,exports){${code}\n})`)(
  require,
  module,
  module.exports,
);
export const { UiIcon } = module.exports;
