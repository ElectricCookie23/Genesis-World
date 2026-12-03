import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

interface Work { doi: string; title: string; year: number; journal: string; cited_by: number; match: string; systems: string[]; abstract?: string; licence: string | null }
const lib = JSON.parse(readFileSync(new URL('../docs/science/library.json', import.meta.url), 'utf8')) as { count: number; works: Work[] };

describe('the science library the rules rest on', () => {
  it('holds at least a thousand peer-reviewed works, a thousand of them plainly on their topic', () => {
    expect(lib.works.length).toBe(lib.count);
    expect(lib.works.length).toBeGreaterThanOrEqual(1000);
    expect(lib.works.filter((w) => w.match === 'strong').length).toBeGreaterThanOrEqual(1000);
  });
  it('lists each work once, citable, and tied to a part of the game', () => {
    expect(new Set(lib.works.map((w) => w.doi.toLowerCase())).size).toBe(lib.works.length);
    for (const w of lib.works) {
      expect(w.doi).toMatch(/^10\./);
      expect(w.title.length).toBeGreaterThan(10);
      expect(w.journal.length).toBeGreaterThan(0);
      expect(w.systems.length).toBeGreaterThan(0);
    }
  });
  it('carries an abstract only where its licence allows reuse', () => {
    for (const w of lib.works) if (w.abstract) expect(['cc-by', 'cc-by-sa', 'cc0', 'public-domain', 'pd']).toContain(w.licence);
  });
});
