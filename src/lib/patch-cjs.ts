import type { Output } from '@swc/core';
import type { Entry } from 'fs-iterator';
import path from 'path';
import { replaceExtension } from './rewrite-extensions.ts';

// https://github.com/vercel/next.js/blob/20b63e13ab2631d6043277895d373aa31a1b327c/packages/next/taskfile-swc.js#L118-L125
export const interop = "/* CJS INTEROP */ if (exports.__esModule && exports.default) { try { Object.defineProperty(exports.default, '__esModule', { value: true }); for (var key in exports) { exports.default[key] = exports[key]; } } catch (_) {}; module.exports = exports.default; }";

// An inline source map comment must stay the last line, where tools look for it.
const INLINE_MAP = /\/\/# sourceMappingURL=data:[^\n]*\s*$/;

export default function patchCJS(entry: Entry, output: Output): string {
  const match = INLINE_MAP.exec(output.code);
  output.code = match ? `${output.code.slice(0, match.index)}${interop}\n${output.code.slice(match.index)}` : output.code + interop;

  return replaceExtension(path.extname(entry.basename));
}
