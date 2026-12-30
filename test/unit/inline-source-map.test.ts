import assert from 'assert';
import path from 'path';
import { transformSync } from 'ts-swc-transform';
import url from 'url';
import bufferFrom from '../lib/buffer-from.ts';

const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const SOURCE = 'const a: number = 1;\nexport const b: number = a + 1;\n';
const COMMENT = /\/\/# sourceMappingURL=data:application\/json;base64,([A-Za-z0-9+/=]+)/;

function transform(compilerOptions: Record<string, unknown>) {
  const tsconfig = { path: path.join(DATA_DIR, 'tsconfig.json'), config: { compilerOptions: { target: 'es2019', module: 'commonjs', ...compilerOptions } } };
  return transformSync(SOURCE, path.join(DATA_DIR, 'src', 'sample.ts'), tsconfig as Parameters<typeof transformSync>[2]);
}

function decode(code: string) {
  const match = COMMENT.exec(code);
  assert.ok(match, 'should end with an inline source map comment');
  return JSON.parse(bufferFrom(match[1], 'base64').toString('utf8'));
}

describe('inlineSourceMap', () => {
  it('appends an inline map and returns none separately', () => {
    const output = transform({ inlineSourceMap: true, inlineSources: true });
    assert.ok(!output.map, 'map should be inline only');
    const map = decode(output.code);
    assert.ok(map.mappings.length > 0, 'should have mappings');
    assert.deepEqual(map.sourcesContent, [SOURCE]);
  });

  it('leaves sourcesContent out with inlineSources false', () => {
    const map = decode(transform({ inlineSourceMap: true, inlineSources: false }).code);
    assert.ok(!map.sourcesContent || map.sourcesContent.length === 0, 'should not embed sources');
  });

  it('leaves sourcesContent out when inlineSources is unset', () => {
    const map = decode(transform({ inlineSourceMap: true }).code);
    assert.ok(!map.sourcesContent || map.sourcesContent.length === 0, 'should not embed sources');
  });

  it('returns a separate map for sourceMap', () => {
    const output = transform({ sourceMap: true });
    assert.ok(output.map, 'should return map');
    assert.ok(!COMMENT.test(output.code), 'should not add a comment');
  });

  it('produces no map when none is asked for', () => {
    const output = transform({});
    assert.ok(!output.map, 'should return no map');
    assert.ok(!COMMENT.test(output.code), 'should not add a comment');
  });
});
