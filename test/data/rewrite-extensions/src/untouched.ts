// The specifiers below are deliberately unresolvable; the test asserts they survive unchanged in the emitted declarations.
// @ts-expect-error
export { default as bare } from 'fake-pkg/file.ts';
// @ts-expect-error
export { default as absolute } from '/abs/file.ts';
// @ts-expect-error
export { default as fileUrl } from 'file:///abs/file.ts';
