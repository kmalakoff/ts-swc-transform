// Buffer.from is the typed arrays' inherited Uint8Array.from on Node 0.8 to 4.4
const hasBufferFrom = typeof Buffer.from === 'function' && (Buffer.from as unknown) !== (Uint8Array as { from?: unknown }).from;

export default function bufferFrom(str: string, encoding: BufferEncoding): Buffer {
  return hasBufferFrom ? Buffer.from(str, encoding) : new Buffer(str, encoding);
}
