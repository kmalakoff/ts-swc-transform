import type { Entry } from 'fs-iterator';
import path from 'path';
import { replaceExtension } from './rewrite-extensions.ts';

export default function patchESM(entry: Entry): string {
  return replaceExtension(path.extname(entry.basename));
}
