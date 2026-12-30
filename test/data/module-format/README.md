# module-format fixture

Sources for `test/integration/module-format.test.ts`: one file per way a `.cts`, `.cjs`, `.mts` or `.mjs` source is written.

- `exports.cts`, `named.cts`: ESM syntax in a CommonJS file, with and without a default export.
- `assigned.cts`, `plain.cjs`: `module.exports`.
- `typed.cts`: `module.exports` beside a type-only import.
- `dyn.cts`: `import()` of a CommonJS file and of an ES module.
- `esm.mts`, `plain.mjs`: ES modules; `esm.mts` imports names from a `.cts`.
- `fromCjs.ts`, `fromEsm.ts`: importers that take the format of the build.
