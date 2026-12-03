// Ready-made worlds: a world that has already been taken from nothing to each age, kept as files beside the page
// (made by `scripts/makeworlds.ts`), so that a visitor can begin in any age in a few seconds. Getting there by
// simulation takes minutes: over a hundred million years of evolution have to be lived through first.
import { decodeSave } from '../sim/portable';
import type { SaveState } from '../sim/snapshot';

export interface ReadyAge { key: string; name: string; year: number; file: string; bytes: number; towns: number; species: number }
export interface ReadyWorld { seed: string; gridN: number; made: string; ages: ReadyAge[] }

const BASE = `${import.meta.env.BASE_URL ?? './'}worlds/`;
/** The world that has been made ready. (One seed: each age of it is several megabytes.) */
export const READY_SEED = 'amber-reef-101';

let listed: Promise<ReadyWorld | null> | null = null;
/** What has been made ready for this seed, or null if nothing has (the files are not there, or the seed is another). */
export function readyWorld(seed: string): Promise<ReadyWorld | null> {
  if (seed !== READY_SEED) return Promise.resolve(null);
  listed ??= fetch(`${BASE}${seed}/index.json`).then((r) => (r.ok ? (r.json() as Promise<ReadyWorld>) : null)).catch(() => null);
  return listed;
}

/** Fetch one age of the ready-made world and unpack it. `onProgress` is told the share fetched, 0..1. */
export async function loadReadyAge(seed: string, age: ReadyAge, onProgress?: (share: number) => void): Promise<SaveState> {
  const res = await fetch(`${BASE}${seed}/${age.file}`);
  if (!res.ok || !res.body) throw new Error(`the ready-made world could not be fetched (${res.status})`);
  // count the bytes as they arrive, then unpack. (A server that says the file is gzip-encoded has the browser unpack
  // it on the way: the bytes then arrive already unpacked, and unpacking them again failed, which left a visitor in a
  // new world with no word why. The first two bytes say which it is.)
  let got = 0;
  const parts: Uint8Array[] = [];
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; onProgress?.(Math.min(1, got / Math.max(1, age.bytes)));
  }
  const bytes = new Uint8Array(got);
  let at = 0;
  for (const part of parts) { bytes.set(part, at); at += part.length; }
  const packed = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const text = packed
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).text()
    : new TextDecoder().decode(bytes);
  return decodeSave(text);
}
