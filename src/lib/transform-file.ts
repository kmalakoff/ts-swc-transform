import type { JscConfig, ModuleConfig, Output } from '@swc/core';
import fs from 'fs';
import type { Entry } from 'fs-iterator';
import mkdirp from 'mkdirp-classic';
import Module from 'module';
import path from 'path';
import Queue from 'queue-cb';

import patchCJS from '../lib/patch-cjs.ts';
import patchESM from '../lib/patch-esm.ts';
import prepareSWCOptions from '../lib/prepare-swc-options.ts';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);

import type { InternalConfigOptions, TargetType, TransformFileCallback } from '../types.ts';

// Read straight off the parsed tsconfig JSON, which is arbitrary data rather than typescript's own CompilerOptions.
interface InternalCompilerOptions {
  rewriteRelativeImportExtensions?: boolean;
}

// swc supports this option (TypeScript's semantics and runtime helper), but @swc/types does not declare it yet.
type RewriteJscConfig = JscConfig & { rewriteRelativeImportExtensions?: boolean };

// Node and TypeScript read these extensions as one module format; every other file takes the build's.
const EXTENSION_FORMATS: Record<string, TargetType | undefined> = { '.mts': 'esm', '.mjs': 'esm', '.cts': 'cjs', '.cjs': 'cjs' };

export default function transformFile(entry: Entry, dest: string, type: TargetType, options: InternalConfigOptions, mode: number | undefined, callback: TransformFileCallback): void {
  let tsconfig = options.tsconfig;
  const ext = path.extname(entry.basename as string);
  const extensionFormat = EXTENSION_FORMATS[ext];
  const format = extensionFormat || type;

  if (format === 'cjs') {
    // es5 is for old Node, which only reaches the CJS build
    const compilerOptions = { ...(tsconfig.config.compilerOptions || {}), module: 'commonjs' as const, ...(type === 'cjs' && { target: 'es5' as const }) };
    tsconfig = { ...tsconfig, config: { ...tsconfig.config, compilerOptions } };
  } else if (extensionFormat) {
    const compilerOptions = { ...(tsconfig.config.compilerOptions || {}), module: 'esnext' as const };
    tsconfig = { ...tsconfig, config: { ...tsconfig.config, compilerOptions } };
  }

  const swcOptions = prepareSWCOptions(tsconfig);
  const swc = _require('@swc/core');
  const baseOptions = ext === '.tsx' || ext === '.jsx' ? swcOptions.tsxOptions : swcOptions.nonTsxOptions;
  const rewrite = ((tsconfig.config.compilerOptions || {}) as unknown as InternalCompilerOptions).rewriteRelativeImportExtensions;
  const jsc: RewriteJscConfig | undefined = rewrite ? { ...baseOptions.jsc, rewriteRelativeImportExtensions: true } : baseOptions.jsc;

  // ESM importers find these files' named exports through the annotation. The ESM build keeps their import(),
  // which is how CommonJS loads ESM; the CJS build lowers it for old Node.
  const moduleConfig = extensionFormat === 'cjs' ? ({ ...baseOptions.module, exportInteropAnnotation: true, ignoreDynamic: type === 'esm' } as ModuleConfig) : baseOptions.module;
  const outDir = path.dirname(path.join(dest, entry.path));
  const sourceFileName = path.relative(outDir, entry.fullPath).split(path.sep).join('/');

  swc
    .transformFile(entry.fullPath, { ...baseOptions, jsc, module: moduleConfig, filename: entry.basename, sourceFileName })
    .then((output: Output) => {
      const extTarget = format === 'esm' ? patchESM(entry) : patchCJS(entry, output);
      const ext = path.extname(entry.path);
      const outPath = path.join(dest, (ext ? entry.path.slice(0, -ext.length) : entry.path) + extTarget);

      mkdirp(path.dirname(outPath), () => {
        const queue = new Queue();
        queue.defer((cb) => fs.writeFile(outPath, output.code, 'utf8', (err) => cb(err)));
        if (output.map && options.sourceMaps) queue.defer((cb) => fs.writeFile(`${outPath}.map`, output.map as string, 'utf8', (err) => cb(err)));
        queue.await((err) => {
          if (err) return callback(err);

          if (mode) {
            const execBits = mode & 0o111;
            if (execBits) {
              fs.chmod(outPath, 0o644 | execBits, (_chmodErr) => {
                callback(null, outPath);
              });
              return;
            }
          }
          callback(null, outPath);
        });
      });
    })
    .catch(callback);
}
