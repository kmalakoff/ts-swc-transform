import assert from 'assert';
import fs from 'fs';
import { safeRmSync } from 'fs-remove-compat';
import Module from 'module';
import path from 'path';
import Pinkie from 'pinkie-promise';
import Queue from 'queue-cb';
import loadConfigSync from 'read-tsconfig-sync';
import { transformDirectory } from 'ts-swc-transform';
import url from 'url';
import vm from 'vm';
import { canRunTypeScript, hasNamedCJSImports } from '../lib/capabilities.ts';
import tsc from '../lib/tsc.ts';

const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const _require = typeof require === 'undefined' ? Module.createRequire(import.meta.url) : require;
const FIXTURE_DIR = path.join(__dirname, '..', 'data', 'module-format');
const SRC_DIR = path.join(FIXTURE_DIR, 'src');
const TMP_DIR = path.join(__dirname, '..', '..', '.tmp', `module-format-${process.pid}`);
const OUT = {
  esm: path.join(TMP_DIR, 'esm'),
  cjs: path.join(TMP_DIR, 'cjs'),
  // the ESM build of a tsconfig that says module commonjs
  commonjsConfig: path.join(TMP_DIR, 'commonjs-config'),
  tscESNext: path.join(TMP_DIR, 'tsc-esnext'),
  tscNodeNext: path.join(TMP_DIR, 'tsc-nodenext'),
};
const COMMONJS_FILES = ['assigned.cjs', 'dyn.cjs', 'exports.cjs', 'named.cjs', 'plain.cjs', 'typed.cjs'];
const ESM_FILES = ['esm.mjs', 'plain.mjs'];
const VALUES = ['default', 'first', 'second', 'left', 'right', 'assigned', 'plain', 'typed'];
// Tests run as CommonJS only on Node < 12.17, which cannot load ES modules
const isESMTest = typeof require === 'undefined';

function read(dir: string, name: string): string {
  return fs.readFileSync(path.join(dir, name), 'utf8');
}

function load(dir: string, name: string) {
  return import(url.pathToFileURL(path.join(dir, name)).href);
}

// Node's own parser: import and export statements do not parse as a script
function isESMSyntax(dir: string, name: string): boolean {
  const source = read(dir, name);
  try {
    new vm.Script(source);
    return false;
  } catch (err) {
    if (!(err instanceof SyntaxError)) throw err;
    return true;
  }
}

describe('module format by extension', () => {
  const globalPromise = global.Promise;
  before((done) => {
    if (typeof global.Promise === 'undefined') global.Promise = Pinkie;
    safeRmSync(TMP_DIR, { recursive: true, force: true });

    const tsconfig = loadConfigSync(SRC_DIR);
    if (!tsconfig) return done(new Error('fixture tsconfig not found'));
    const commonjsConfig = { ...tsconfig, config: { ...tsconfig.config, compilerOptions: { ...tsconfig.config.compilerOptions, module: 'commonjs' as const } } };

    const queue = new Queue(1);
    queue.defer((cb) => transformDirectory(SRC_DIR, OUT.esm, 'esm', {}, (err) => cb(err)));
    queue.defer((cb) => transformDirectory(SRC_DIR, OUT.cjs, 'cjs', {}, (err) => cb(err)));
    queue.defer((cb) => transformDirectory(SRC_DIR, OUT.commonjsConfig, 'esm', { tsconfig: commonjsConfig }, (err) => cb(err)));
    queue.defer((cb) => {
      fs.writeFileSync(path.join(OUT.esm, 'package.json'), '{"type":"module"}', 'utf8');
      fs.writeFileSync(path.join(OUT.cjs, 'package.json'), '{"type":"commonjs"}', 'utf8');
      cb();
    });
    if (canRunTypeScript) {
      const project = path.join(FIXTURE_DIR, 'tsconfig.json');
      queue.defer((cb) => tsc(['-p', project, '--noCheck', '--outDir', OUT.tscESNext], cb));
      queue.defer((cb) => tsc(['-p', project, '--noCheck', '--outDir', OUT.tscNodeNext, '--module', 'nodenext', '--moduleResolution', 'nodenext'], cb));
    }
    queue.await(done);
  });
  after(() => {
    global.Promise = globalPromise;
    safeRmSync(TMP_DIR, { recursive: true, force: true });
  });

  describe('CJS build', () => {
    it('CommonJS outputs load with require', () => {
      assert.deepEqual(_require(path.join(OUT.cjs, 'fromCjs.js')).values, VALUES);
      const main = _require(path.join(OUT.cjs, 'exports.cjs'));
      assert.equal(main(), 'default');
      assert.equal(main.default(), 'default');
      assert.equal(main.first, 'first');
      assert.equal(_require(path.join(OUT.cjs, 'named.cjs')).right, 'right');
    });

    it('lowers import() in a .cts to require', (done) => {
      assert.ok(read(OUT.cjs, 'dyn.cjs').indexOf('import(') === -1, 'dyn.cjs has no import()');
      _require(path.join(OUT.cjs, 'dyn.cjs'))
        .loadCommonJS()
        .then((m: { default: { assigned: string } }) => {
          assert.equal(m.default.assigned, 'assigned');
          done();
        })
        .catch(done);
    });

    it('writes .mts and .mjs exactly as the ESM build does', () => {
      ESM_FILES.forEach((name) => assert.equal(read(OUT.cjs, name), read(OUT.esm, name), name));
    });

    it('ESM outputs load, with named imports from its CommonJS outputs', async function () {
      if (!isESMTest || !hasNamedCJSImports) return this.skip();
      assert.equal((await load(OUT.cjs, 'esm.mjs')).mts, 'left-right');
      assert.equal((await load(OUT.cjs, 'plain.mjs')).mjs, 'mjs');
    });
  });

  describe('ESM build', () => {
    it('CommonJS outputs load from ES modules, by name and by default', async function () {
      if (!isESMTest || !hasNamedCJSImports) return this.skip();
      assert.deepEqual((await load(OUT.esm, 'fromCjs.js')).values, VALUES);
      const main = (await load(OUT.esm, 'exports.cjs')).default;
      assert.equal(main(), 'default');
      assert.equal(main.default(), 'default');
    });

    it('keeps import() in a .cts, so it can load an ES module', async function () {
      assert.ok(read(OUT.esm, 'dyn.cjs').indexOf('import("./esm.mjs")') !== -1, 'dyn.cjs keeps import()');
      if (!isESMTest || !hasNamedCJSImports) return this.skip();
      const dyn = (await load(OUT.esm, 'dyn.cjs')).default;
      assert.equal((await dyn.loadESM()).mts, 'left-right');
      assert.equal((await dyn.loadCommonJS()).default.assigned, 'assigned');
    });

    it('ESM outputs load', async function () {
      if (!isESMTest || !hasNamedCJSImports) return this.skip();
      assert.deepEqual((await load(OUT.esm, 'fromEsm.js')).values, ['left-right', 'mjs']);
    });

    it('writes .mts and .mjs as ES modules when the tsconfig says module commonjs', () => {
      ESM_FILES.forEach((name) => assert.equal(read(OUT.commonjsConfig, name), read(OUT.esm, name), name));
      assert.ok(read(OUT.commonjsConfig, 'fromEsm.js').indexOf('exports') !== -1, 'a .ts file still follows the tsconfig');
    });
  });

  describe('against tsc', () => {
    it('writes each explicit extension in the format tsc does under esnext and nodenext', function () {
      if (!canRunTypeScript) return this.skip();
      [OUT.esm, OUT.cjs, OUT.tscESNext, OUT.tscNodeNext].forEach((dir) => {
        ESM_FILES.forEach((name) => assert.ok(isESMSyntax(dir, name), `${path.basename(dir)}/${name} is an ES module`));
        COMMONJS_FILES.forEach((name) => assert.ok(!isESMSyntax(dir, name), `${path.basename(dir)}/${name} is CommonJS`));
      });
    });
  });
});
