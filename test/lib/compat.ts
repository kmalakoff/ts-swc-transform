/**
 * Compatibility Layer for Node.js 0.8+
 * Local to this package - contains only needed functions.
 */

/**
 * Buffer.from wrapper for Node.js 0.8+
 * - Uses native Buffer.from on Node 4.5+ / ES2015+
 * - Falls back to new Buffer() constructor on Node 0.8-4.4
 */
const hasBufferFrom = typeof Buffer.from === 'function' && Buffer.from !== Uint8Array.from;

export function bufferFrom(data: string | number[] | Buffer | Uint8Array, encoding?: BufferEncoding): Buffer {
  if (hasBufferFrom) {
    if (typeof data === 'string') {
      return Buffer.from(data, encoding);
    }
    return Buffer.from(data as number[] | Buffer);
  }
  // Node 0.8-4.4 fallback using deprecated Buffer constructor
  // biome-ignore lint/suspicious/noExplicitAny: Buffer constructor signature changed between Node versions
  return new (Buffer as any)(data, encoding);
}
