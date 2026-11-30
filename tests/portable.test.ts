// A saved world as text (the ready-made worlds of the Ages panel): what is written reads back as the same world.
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { saveSimulation, loadSimulation, packSave } from '../src/sim/snapshot';
import { encodeSave, decodeSave } from '../src/sim/portable';

describe('a world kept as text', () => {
  it('keeps typed arrays, maps, sets and numbers that are not finite', () => {
    const save = { version: 1, seed: 's', gridN: 3, simYear: 5, savedAt: 0, name: 'n', data: { a: new Float32Array([1.5, -2, 0]), b: new Int32Array([7, -9]), c: new Uint8Array(70000).fill(3), m: new Map([[1, 'one']]), s: new Set([4, 5]), inf: Infinity, nested: { __nested: { d: new Float64Array([Math.PI]) } }, list: [1, 'two', null], gaps: [1, undefined, 3] } };
    const back = decodeSave(encodeSave(save as never)) as unknown as typeof save;
    expect(back.data.a).toBeInstanceOf(Float32Array);
    expect([...back.data.a]).toEqual([1.5, -2, 0]);
    expect(back.data.b).toBeInstanceOf(Int32Array);
    expect([...back.data.b]).toEqual([7, -9]);
    expect(back.data.c.length).toBe(70000);
    expect(back.data.c[69999]).toBe(3);
    expect(back.data.m.get(1)).toBe('one');
    expect(back.data.s.has(5)).toBe(true);
    expect(back.data.inf).toBe(Infinity);
    expect(back.data.nested.__nested.d[0]).toBe(Math.PI);
    expect(back.data.list).toEqual([1, 'two', null]);
    expect(back.data.list[2]).toBeNull();
    expect(back.data.gaps.length).toBe(3);
    expect(back.data.gaps[1]).toBeUndefined();
    expect(back.data.gaps[2]).toBe(3);
    expect(back.seed).toBe('s');
  });

  it('a world loaded from its text goes on to the same future as the world it was written from', () => {
    const sim = new Simulation('ember-isle-505', 15);
    while (sim.simYear < 24e6) sim.step(15000);
    const text = encodeSave(packSave(saveSimulation(sim, 'kept')));
    const back = new Simulation('ember-isle-505', 15);
    loadSimulation(back, decodeSave(text));
    expect(back.simYear).toBe(sim.simYear);
    for (let i = 0; i < 300; i++) { sim.step(15000); back.step(15000); }
    expect(back.creatures.species.length).toBe(sim.creatures.species.length);
    expect(back.events.events.length).toBe(sim.events.events.length);
    expect(back.events.events.map((e) => e.title).slice(-20)).toEqual(sim.events.events.map((e) => e.title).slice(-20));
    expect(back.world.seaLevel).toBe(sim.world.seaLevel);
  });
});
