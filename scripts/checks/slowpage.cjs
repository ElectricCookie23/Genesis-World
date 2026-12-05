// A page that draws slowly must not be buried by its own worker (found 2026-12-05 by the random-press check, which
// stopped answering with the browser at four gigabytes). The world is skipped to a late age (9 by default), time is
// set running at 10x, where the planet is sent at the full rate, and the view goes down among a herd, where each
// snapshot costs the page most. Under the software renderer a frame takes seconds, which is the point: every dozen
// seconds the page is asked a question and how long it takes to answer is printed, with the browser's memory. Before
// the worker waited for the page, answers took 30 to 95 seconds; they should take about one frame. Passes when the
// slowest answer is under twenty seconds and the console is clean.
// Usage: node slowpage.cjs [herd|city|wild, default herd] [seconds to watch, default 150]   (ERA=<n>, SPEED=<index>)
const { open } = require('./h.cjs');
const { execSync } = require('child_process');
(async () => {
  const speed = Number(process.env.SPEED || 2), what = process.argv[2] || 'herd', secs = Number(process.argv[3] || 150), era = Number(process.env.ERA || 9);
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', [1280, 800]);
  await h.page.waitForTimeout(6000);
  await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
  const t0 = Date.now();
  for (;;) { await h.page.waitForTimeout(6000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? { topEra: s.topEra ?? -1, skipTo: s.skipTo ?? null } : null; }); if (s && s.skipTo === null && s.topEra >= era) break; if (Date.now() - t0 > 8 * 60000) break; }
  await h.page.evaluate((sp) => __genesis.actions.setSpeed(sp), speed);
  await h.page.waitForTimeout(3000);
  const cdp = await h.page.context().newCDPSession(h.page);
  const heap = async () => { const m = await cdp.send('Runtime.getHeapUsage').catch(() => null); return m ? Math.round(m.usedSize / 1048576) : -1; };
  const rss = () => { try { return execSync("ps -eo rss,args | awk '/type=renderer/ && !/awk/ {s+=$1} END {print int(s/1024)}'").toString().trim() + '/' + execSync("ps -eo rss,args | awk '/type=gpu-process/ && !/awk/ {s+=$1} END {print int(s/1024)}'").toString().trim(); } catch { return '?'; } };
  let worst = 0;
  const look = async (name) => { const t = Date.now(); const r = await h.page.evaluate(() => { const g = __genesis, i = g.scene.renderer.info; let meshes = 0, geos = new Set(); g.scene.scene && g.scene.scene.traverse && g.scene.scene.traverse((o) => { if (o.isMesh) { meshes++; geos.add(o.geometry); } }); return { dist: +g.scene.cam.dist.toFixed(4), geometries: i.memory ? i.memory.geometries : -1, textures: i.memory ? i.memory.textures : -1, calls: i.render ? i.render.drawCalls ?? i.render.calls : -1, meshes, geos: geos.size, year: Math.round(g.state.stats.simYear), speed: g.state.speedIndex }; }); const took = Date.now() - t; if (name !== 'before') worst = Math.max(worst, took); console.log(name.padEnd(14), 'renderer/gpu', rss(), 'MB; heap', await heap(), 'MB;', JSON.stringify(r), `(answered in ${took} ms)`); };
  await look('before');
  await h.page.evaluate((w) => __genesis.actions.goTo(w), what);
  const t1 = Date.now();
  while (Date.now() - t1 < secs * 1000) { await h.page.waitForTimeout(12000); await look(`+${Math.round((Date.now() - t1) / 1000)} s`); }
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  console.log(errors.slice(0, 5).join('\n') || 'console clean');
  console.log(worst < 20000 && !errors.length ? `THE PAGE KEPT ANSWERING (slowest answer ${(worst / 1000).toFixed(1)} s)` : `NOT AS EXPECTED (slowest answer ${(worst / 1000).toFixed(1)} s)`);
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
