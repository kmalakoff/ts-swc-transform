const [major, minor] = process.versions.node.split('.').map(Number);

// typescript's engines field: >=14.17
export const canRunTypeScript = major > 14 || (major === 14 && minor >= 17);
// Node reads the named exports of a CommonJS module for ESM importers from 12.20 and 14.13
export const hasNamedCJSImports = major > 14 || (major === 14 && minor >= 13) || (major === 12 && minor >= 20);
