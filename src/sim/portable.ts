// A saved world as text, so that it can be kept in a file and read back anywhere: ready-made worlds that begin in a
// chosen age are shipped this way (see `scripts/makeworlds.ts`). A save is plain data but for its typed arrays,
// Maps and Sets, numbers that are not finite and places left empty; each of those is written as a small tagged object and turned back on reading.
import type { SaveState } from './snapshot';

const KINDS: Record<string, { new(buffer: ArrayBuffer): ArrayBufferView }> = {
  Float32Array, Float64Array, Int32Array, Uint32Array, Int16Array, Uint16Array, Int8Array, Uint8Array, Uint8ClampedArray,
};

function toBase64(bytes: Uint8Array): string {
  let out = '';
  // (in pieces: one call with a few million arguments overflows the stack)
  for (let i = 0; i < bytes.length; i += 0x6000) out += btoa(String.fromCharCode(...bytes.subarray(i, i + 0x6000)));
  return out;
}

function fromBase64(text: string): Uint8Array {
  const bin = atob(text);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** The save as one string of JSON. */
export function encodeSave(save: SaveState): string {
  return JSON.stringify(save, (_key, v: unknown) => {
    if (ArrayBuffer.isView(v) && !(v instanceof DataView)) {
      const a = v as unknown as { constructor: { name: string }; buffer: ArrayBuffer; byteOffset: number; byteLength: number };
      return { __typed: a.constructor.name, b64: toBase64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)) };
    }
    if (v instanceof Map) return { __map: [...v.entries()] };
    if (v instanceof Set) return { __set: [...v.values()] };
    if (typeof v === 'number' && !Number.isFinite(v)) return { __num: String(v) };
    // (an empty place in a list would be written as null, and null is not nothing: code that asks whether a thing
    // has happened yet by `=== undefined` would be told it had)
    if (v === undefined) return { __undef: 1 };
    return v;
  });
}

/** The save that `encodeSave` wrote. */
export function decodeSave(text: string): SaveState {
  return JSON.parse(text, (_key, v: unknown) => {
    if (v && typeof v === 'object') {
      const o = v as { __typed?: string; b64?: string; __map?: [unknown, unknown][]; __set?: unknown[]; __num?: string; __undef?: number };
      if (o.__undef === 1) return undefined;
      if (typeof o.__typed === 'string' && typeof o.b64 === 'string') {
        const kind = KINDS[o.__typed];
        if (!kind) throw new Error(`a saved world holds an array of a kind this version cannot read: ${o.__typed}`);
        const bytes = fromBase64(o.b64);
        // (a copy, so that the array starts where its kind needs it to)
        return new kind(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
      }
      if (Array.isArray(o.__map)) return new Map(o.__map);
      if (Array.isArray(o.__set)) return new Set(o.__set);
      if (typeof o.__num === 'string') return Number(o.__num);
    }
    return v;
  }) as SaveState;
}
