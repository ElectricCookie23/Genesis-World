// One seed, one world, in node and in the browser? Node makes the ready-made ages of the Ages panel and runs the
// tests; the browser grows the world a visitor sees. The engine's own sine, exponential, power and logarithm
// differ in their last bits between the two, and a world is chaotic: the same seed reached its history a million
// and a half years apart (decision 301), until the simulation was given arithmetic of its own (src/shared/dmath.ts).
// Here the page's worker is run in node (worldprint.ts) and in the page, both skip to the same mark late in the
// world's prehistory (the first fire: some sixty million years of weather, drift and evolution), and the two saved
// worlds are compared part by part, to the bit.
// Usage: node nodepage.cjs      (SEED, MARK=first-fire, or a number: skip on into history until a country reaches that age; DETAIL=part,part opens those parts and says where they differ)
const { open } = require('./h.cjs');
const print = require('./printfn.cjs');
const { execFile } = require('child_process');
const path = require('path');
(async () => {
  const seed = process.env.SEED || 'amber-reef-101', mark = process.env.MARK || 'first-fire', detail = (process.env.DETAIL || '').split(',').filter(Boolean);
  // node's world, beside the page's (two processes)
  const node = new Promise((res, rej) => execFile('npx', ['tsx', path.join(__dirname, 'worldprint.ts'), seed, mark, detail.join(',')], { cwd: path.resolve(__dirname, '../..'), maxBuffer: 1 << 27, timeout: 45 * 60000 },
    (err, out, errOut) => { if (err) rej(new Error('node\'s world was not grown: ' + String(errOut || err).slice(0, 400))); else res(JSON.parse(out.trim().split('\n').pop())); }));
  const h = await open('webgl', null, [640, 400]);
  const page = h.page;
  await page.addInitScript(() => {
    const W = window.Worker;
    window.__workers = [];
    window.Worker = class extends W { constructor(...a) { super(...a); window.__workers.push(this); } };
  });
  await h.go('&noadapt&dsize=96&esize=96&eiter=40');
  await page.waitForTimeout(3000);
  await page.evaluate(([fn, mark, detail]) => {
    const g = __genesis, w = window.__workers[0];
    const print = (0, eval)('(' + fn + ')');
    let skipping = false, asked = false;
    w.addEventListener('message', (e) => {
      const m = e.data;
      if (m.type === 'stats') { if (m.stats.skipTo !== undefined) skipping = true; else if (skipping && !asked) { asked = true; w.postMessage({ type: 'save', name: 'print', slot: 'print' }); } }
      if (m.type === 'saved' && m.slot === 'print') window.__print = print(m.save, detail);
    });
    // (time stands still but for the skip, so the world is saved exactly where the skip left it)
    g.setSpeed(0); g.scene.renderer.setSize(64, 40, false);
    g.send(/^\d+$/.test(mark) ? { type: 'warp', years: 200e6, untilEra: Number(mark) } : { type: 'warp', years: 200e6, untilMark: mark });
  }, [print.toString(), mark, detail]);
  const t0 = Date.now();
  let there = null;
  while (!there && Date.now() - t0 < 40 * 60000) { await page.waitForTimeout(4000); there = await page.evaluate(() => window.__print || null); }
  const agent = await page.evaluate(() => navigator.userAgent);
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  await h.browser.close();
  if (!there) { console.log('THE PAGE NEVER REACHED THE MARK'); process.exit(1); }
  const here = await node;
  let bad = 0;
  console.log(`seed ${seed}, skipped to "${mark}": node ${process.version} holds year ${Math.round(here.year).toLocaleString('en')} (${here.items.toLocaleString('en')} numbers and letters of it), ${(/Chrome\/[\d.]+/.exec(agent) || [agent])[0]} holds year ${Math.round(there.year).toLocaleString('en')} (${there.items.toLocaleString('en')})`);
  if (here.year !== there.year) { bad++; console.log('   THE MARK FALLS IN DIFFERENT YEARS'); }
  const keys = [...new Set([...Object.keys(here.parts), ...Object.keys(there.parts)])];
  const off = keys.filter((k) => here.parts[k] !== there.parts[k]);
  console.log(`of the ${keys.length} parts of the saved world, ${keys.length - off.length} are the same to the bit${off.length ? '; DIFFERENT: ' + off.join(', ') : ''}`);
  if (off.length || here.whole !== there.whole) bad++;
  const tell = (path, x, y) => {
    if (typeof x === 'string' || typeof y === 'string' || !x || !y) { if (x !== y) console.log(`   ${path}: node ${typeof x === 'string' ? x.slice(0, 500) : x ? 'has it' : 'has none'}\n   ${' '.repeat(path.length)}  page ${typeof y === 'string' ? y.slice(0, 500) : y ? 'has it' : 'has none'}`); return; }
    let shown = 0;
    for (const k of [...new Set([...Object.keys(x), ...Object.keys(y)])]) { if (JSON.stringify(x[k]) === JSON.stringify(y[k])) continue; if (shown++ < 12) tell(`${path}.${k}`, x[k], y[k]); }
    if (shown > 12) console.log(`   ${path}: and ${shown - 12} more`);
  };
  for (const k of detail) tell(k, (here.inside || {})[k], (there.inside || {})[k]);
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  console.log(bad === 0 ? 'ONE SEED IS ONE WORLD IN NODE AND IN THE BROWSER' : `${bad} THINGS WRONG`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
