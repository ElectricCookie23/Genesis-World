// A forest from far out down to inside the trees: is there a pattern from afar, and what does the ground view show?
// node scripts/checks/forestviews.js <outdir> [extra address parameters]   (the built game on port 5204)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2], extra = process.argv[3] || '';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 720, height: 460 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[error]', m.text().slice(0, 240)); });
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&skip&fresh&webgl&noadapt&dsize=128&esize=128&eiter=40` + extra, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats, null, { timeout: 300000 });
  await wait(5000);
  await p.evaluate(() => { const g = __genesis; g.scene.renderer.setSize(160, 100, false); g.update({ hintStep: 99, uiHidden: true }); g.setSpeed(0); g.send({ type: 'warp', years: 70e6, through: true }); });
  await p.waitForFunction(() => { const s = __genesis.state; return s.stats.simYear > 69e6; }, null, { timeout: 1500000 });
  await wait(4000);
  const spot = await p.evaluate(() => { const g = __genesis, sc = g.scene, c = sc.vegetationCells(), G = sc.vegetation.grid; let best = 0, bv = -1; for (let i = 0; i < G.count; i++) { if (c.elevation[i] < c.seaLevel || Math.abs(G.lat[i]) > 0.6) continue; let v = c.canopy[i] + c.vegetation[i] * 0.2; for (let k = 0; k < 6; k++) { const j = G.neighbors[i * 6 + k]; if (j >= 0) v += c.canopy[j] * 0.3; } if (v > bv) { bv = v; best = i; } } sc.renderer.setSize(720, 460, false); g.update({ panel: 'none', uiHidden: true, selectedSpecies: -1 }); return [G.lon[best], G.lat[best]]; });
  const look = async (dist, name, tilt, pause = 14000) => {
    await p.evaluate(([lon, lat, dist, tilt]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - 0.5; sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, dist); if (tilt !== null) sc.cam.tiltTo(tilt); }, [spot[0], spot[1], dist, tilt]);
    await wait(pause);
    console.log(name, await p.evaluate(() => [...__genesis.scene.vegetation.full.entries()].filter(([, s]) => s.n).map(([f, s]) => f + ' ' + s.n).join(', ')));
    await p.screenshot({ path: out + '/' + name + '.png', timeout: 240000 }).catch((e) => console.log('shot failed', String(e).slice(0, 80)));
  };
  await look(2.0, 'fv-orbit', null);
  await look(1.4, 'fv-1.4', null);
  await look(0.9, 'fv-0.9', null);
  await look(0.3, 'fv-0.3', null);
  await look(0.012, 'fv-ground', -0.4, 18000);
  await look(0.004, 'fv-inside-a', -0.4, 16000);
  await wait(400);
  await p.screenshot({ path: out + '/fv-inside-b.png', timeout: 240000 }).catch(() => {});
  await b.close().catch(() => {});
})();
