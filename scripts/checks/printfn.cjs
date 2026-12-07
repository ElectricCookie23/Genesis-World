// The fingerprint of a saved world: every number, text and array of it folded into one figure, part by part. Two
// worlds with the same figures are the same to the bit. One plain function with nothing outside it, so that the
// same text can be run in node and handed to a page (nodepage.cjs, worldprint.ts).
module.exports = function print(save, detail) {
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  let a = 0, b = 0, n = 0;
  const mix = (v) => { a = Math.imul(a ^ v, 16777619) >>> 0; b = (Math.imul(b, 31) + v + (a >>> 7)) >>> 0; n++; };
  // (a not-a-number is one thing, whatever bits the machine gave it)
  const num = (x) => { if (x !== x) { mix(0x7ff80000); return; } f[0] = x; mix(u[0]); mix(u[1]); };
  const str = (s) => { mix(s.length); for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i)); };
  const walk = (v) => {
    if (v === null) { mix(1); return; }
    if (v === undefined) { mix(2); return; }
    const t = typeof v;
    if (t === 'number') { mix(3); num(v); return; }
    if (t === 'string') { mix(4); str(v); return; }
    if (t === 'boolean') { mix(v ? 5 : 6); return; }
    if (t === 'bigint') { mix(7); str(String(v)); return; }
    if (t === 'function') { mix(13); return; }
    if (ArrayBuffer.isView(v)) { mix(8); mix(v.length); for (let i = 0; i < v.length; i++) num(Number(v[i])); return; }
    if (Array.isArray(v)) { mix(9); mix(v.length); for (let i = 0; i < v.length; i++) walk(v[i]); return; }
    if (v instanceof Map) { mix(10); mix(v.size); for (const [k, x] of v) { walk(k); walk(x); } return; }
    if (v instanceof Set) { mix(11); mix(v.size); for (const x of v) walk(x); return; }
    mix(12);
    // (a thing that is not there and a thing set to nothing are one: a save written to a file loses the second)
    for (const k of Object.keys(v)) { if (v[k] === undefined || (v === save ? k === 'savedAt' || k === 'name' : k === drop)) continue; str(k); walk(v[k]); }
  };
  // What is left out: when the save was made and what it was called; and two things that are not the world but
  // what the page has been told of it so far, which depends on when it last asked: the events not yet handed over
  // (`fresh`, in the part `events`) and whether the land has been redrawn since it last changed (`terrainDirty`).
  let drop = '';
  const told = (k) => k === 'terrainDirty';
  const one = (v) => { a = 0x811c9dc5; b = 0x1234567; walk(v); return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0'); };
  const parts = {};
  const data = save && save.data && typeof save.data === 'object' ? save.data : {};
  for (const k of Object.keys(data)) { if (told(k) || data[k] === undefined) continue; drop = k === 'events' ? 'fresh' : ''; parts[k] = one(data[k]); }
  drop = '';
  let whole = '';
  for (const k of Object.keys(parts)) whole += parts[k];
  whole = one([save.seed, save.simYear, save.gridN, save.version, whole]);
  // (asked for by name, a part is opened three levels deep, and what is small is given as it is, to say where two worlds part)
  const inside = {};
  const small = (v) => {
    let j;
    try { j = JSON.stringify(v, (k, x) => ArrayBuffer.isView(x) ? `[${x.length} numbers]` : x instanceof Map || x instanceof Set ? [...x] : typeof x === 'bigint' ? String(x) : x); } catch (e) { j = undefined; }
    return j !== undefined && j.length <= 500 ? j : one(v);
  };
  const open = (v, depth) => {
    if (v === null || typeof v !== 'object' || ArrayBuffer.isView(v)) return small(v);
    // (a part wrapped for saving is opened as what it wraps)
    const keys = Array.isArray(v) || v instanceof Map || v instanceof Set ? [] : Object.keys(v);
    if (keys.length === 1 && /^__/.test(keys[0])) return open(v[keys[0]], depth);
    if (depth === 0) return small(v);
    const o = {};
    if (Array.isArray(v)) { o['(length)'] = String(v.length); for (let i = 0; i < v.length && i < 6000; i++) o[i] = v.length <= 40 ? open(v[i], depth - 1) : small(v[i]); }
    else if (v instanceof Map) { o['(size)'] = String(v.size); let i = 0; for (const [k, x] of v) { if (i++ < 6000) o[String(k)] = small(x); } }
    else if (v instanceof Set) { o['(size)'] = String(v.size); o['(all)'] = small(v); }
    else for (const k of keys) { if (k !== drop && v[k] !== undefined) o[k] = open(v[k], depth - 1); }
    return o;
  };
  for (const k of detail || []) if (k in data && !told(k)) { drop = k === 'events' ? 'fresh' : ''; inside[k] = open(data[k], 3); }
  drop = '';
  return { year: save.simYear, seed: save.seed, whole, parts, inside, items: n };
};
