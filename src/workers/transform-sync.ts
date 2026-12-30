import type { Output } from '@swc/core';
import Module from 'module';
import path from 'path';
import prepareSWCOptions from '../lib/prepare-swc-options.ts';
import type { TSConfig } from '../types.ts';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);

export default function transformSyncWorker(contents: string, fileName: string, tsconfig: TSConfig): Output {
  const swcOptions = prepareSWCOptions(tsconfig);
  const swc = _require('@swc/core');
  const ext = path.extname(fileName);

  return swc.transformSync(contents, {
    ...(ext === '.tsx' || ext === '.jsx' ? swcOptions.tsxOptions : swcOptions.nonTsxOptions),
    filename: fileName,
  });
}
