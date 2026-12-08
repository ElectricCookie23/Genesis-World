// Is a ready-made age the world the page grows? The Ages panel offers the published seed "kept ready at the first
// year of that age" and calls it the same world. The ages are made by scripts/makeworlds.ts when the site is
// published; here a published age is fetched, unpacked, and compared part by part, to the bit, with the world the
// page's own worker holds when it is skipped to the same point (worldprint.ts, in node: nodepage.cjs shows that
// node's world is the browser's).
// Usage: node readyage.cjs      (BASE=https://.../ the published site; AGES=fires:first-fire,walls:3 by default:
//                                the age's key in the list and the mark the worker is skipped to; DETAIL=part,part)
const { execFileSync, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const print = require('./printfn.cjs');
void print;
(async () => {
  const base = process.env.BASE || 'https://electriccookie23.github.io/Genesis-World/';
  const root = path.resolve(__dirname, '../..');
  const detail = process.env.DETAIL || '';
  const curl = (url, to) => execFileSync('curl', ['-sS', '--fail', '-L', '--max-time', '120', ...(to ? ['-o', to] : []), url], { maxBuffer: 1 << 26 });
  const tsx = (args) => new Promise((res, rej) => execFile('npx', ['tsx', ...args], { cwd: root, maxBuffer: 1 << 27, timeout: 45 * 60000 }, (err, out, errOut) => { if (err) rej(new Error(String(errOut || err).slice(0, 400))); else res(JSON.parse(out.trim().split('\n').pop())); }));
  const seed = process.env.SEED || 'amber-reef-101';
  const index = JSON.parse(curl(`${base}worlds/${seed}/index.json`).toString());
  console.log(`${base}: the ready-made ages of ${index.seed}, made ${index.made}: ${index.ages.length} ages`);
  let bad = 0;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'age-'));
  for (const pair of (process.env.AGES || 'fires:first-fire,walls:3').split(',')) {
    const [key, mark] = pair.split(':');
    const age = index.ages.find((a) => a.key === key);
    if (!age) { bad++; console.log(`   NO AGE "${key}" IN THE LIST`); continue; }
    const file = path.join(tmp, age.file);
    curl(`${base}worlds/${seed}/${age.file}`, file);
    const [made, grown] = await Promise.all([tsx([path.join(__dirname, 'ageprint.ts'), file, detail]), tsx([path.join(__dirname, 'worldprint.ts'), seed, mark, detail, 'loaded'])]);
    const keys = [...new Set([...Object.keys(made.parts), ...Object.keys(grown.parts)])];
    const off = keys.filter((k) => made.parts[k] !== grown.parts[k]);
    console.log(`"${age.name}": published at year ${Math.round(made.year).toLocaleString('en')}, grown here to year ${Math.round(grown.year).toLocaleString('en')}; of ${keys.length} parts ${keys.length - off.length} are the same to the bit${off.length ? '; DIFFERENT: ' + off.join(', ') : ''}`);
    if (made.year !== grown.year || off.length || made.whole !== grown.whole) bad++;
    const tell = (p, x, y) => {
      if (typeof x === 'string' || typeof y === 'string' || !x || !y) { if (x !== y) console.log(`   ${p}: published ${typeof x === 'string' ? x.slice(0, 400) : x ? 'has it' : 'has none'}\n   ${' '.repeat(p.length)}  grown     ${typeof y === 'string' ? y.slice(0, 400) : y ? 'has it' : 'has none'}`); return; }
      let shown = 0;
      for (const k of [...new Set([...Object.keys(x), ...Object.keys(y)])]) { if (JSON.stringify(x[k]) === JSON.stringify(y[k])) continue; if (shown++ < 10) tell(`${p}.${k}`, x[k], y[k]); }
      if (shown > 10) console.log(`   ${p}: and ${shown - 10} more`);
    };
    for (const k of detail.split(',').filter(Boolean)) tell(k, (made.inside || {})[k], (grown.inside || {})[k]);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(bad === 0 ? 'A READY-MADE AGE IS THE WORLD THE PAGE GROWS' : `${bad} THINGS WRONG`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
