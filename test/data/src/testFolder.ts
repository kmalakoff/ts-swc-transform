import assert from 'assert';
import exit from 'exit-compat';

import requireFolder from './requireFolder.cjs';
// The fixture is a CommonJS .cts that sets module.exports, which TypeScript can only type with export =, and erasableSyntaxOnly forbids that.
// @ts-expect-error
import requireFolderCTS from './requireFolderCTS.cts';

assert.equal(requireFolder, 'folder', 'folder not equal to folder');
assert.equal(requireFolderCTS, 'folder', 'folder not equal to folder');

console.log('Success!');

exit(0); // ensure stdout is drained
