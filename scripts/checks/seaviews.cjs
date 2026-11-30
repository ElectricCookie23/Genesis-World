// Under the sea beside the most numerous swimmers, by day and by night; and a beach, twice, a second apart.
// node scripts/checks/seaviews.cjs <outdir>   (the built game on port 5204, or PORT=...)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 720, height: 460 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[error]', m.text().slice(0, 240)); });
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&skip&fresh&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats, null, { timeout: 300000 });
  await wait(5000);
  await p.evaluate(() => { const g = __genesis; g.scene.renderer.setSize(160, 100, false); g.update({ hintStep: 99, uiHidden: true }); g.setSpeed(0); g.send({ type: 'warp', years: 70e6, through: true }); });
  await p.waitForFunction(() => __genesis.state.stats.simYear > 69e6, null, { timeout: 1500000 });
  await wait(4000);
  const shot = async (name) => { await p.screenshot({ path: out + '/' + name + '.png', timeout: 240000 }).catch((e) => console.log('shot failed', String(e).slice(0, 80))); console.log(name); };
  // ---- a beach: two pictures a second apart, and how much of the shore band changed between them
  const beach = await p.evaluate(() => { const g = __genesis, sc = g.scene, c = sc.vegetationCells(), G = sc.vegetation.grid; sc.renderer.setSize(720, 460, false); g.update({ selectedSpecies: -1, panel: 'none', uiHidden: true }); for (let i = 0; i < G.count; i += 3) { if (c.biome[i] !== 3 || Math.abs(G.lat[i]) > 0.5) continue; let wet = 0; for (let k = 0; k < 6; k++) { const j = G.neighbors[i * 6 + k]; if (j >= 0 && c.elevation[j] < c.seaLevel) wet++; } if (wet >= 2 && wet <= 4) return [G.lon[i], G.lat[i]]; } return null; });
  if (beach && !process.env.NOBEACH) {
    await p.evaluate(([lon, lat]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - 0.5; sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, 0.012); sc.cam.tiltTo(-0.3); }, beach);
    await wait(16000);
    // (two pictures a few seconds apart, to be compared by eye or with a difference of the files: reading the canvas
    // back from the page gives nothing, and film grain alone changes every pixel a little)
    await shot('sea-beach-a'); await wait(7000); await shot('sea-beach-b');
  } else console.log('no beach found');
  // ---- under the sea beside the swimmers
  const sea = await p.evaluate(() => { const g = __genesis; const sp = [...g.state.species.values()].filter((x) => x.extinctYear < 0 && x.land < 0.5).sort((a, b) => b.pop - a.pop)[0]; return sp ? { name: sp.name, uv: g.actions.mapPoint(sp.homeCell) } : null; });
  if (sea) {
    const lon = sea.uv[0] * Math.PI * 2 - Math.PI, lat = (0.5 - sea.uv[1]) * Math.PI;
    for (const night of [false, true]) {
      await p.evaluate(([lon, lat, night]) => { const sc = __genesis.scene; sc.underwater = true; sc.daySpeed = 0; sc.dayAngle = lon - (night ? 3.3 : 0.5); sc.cam.setImmediate(lon, lat, 0.006); sc.cam.tiltTo(-0.5); }, [lon, lat, night]);
      await wait(18000);
      console.log(night ? 'night' : 'day', await p.evaluate(() => { const sc = __genesis.scene; const sw = sc.creatures.individuals.filter((i) => i.medium === 0); const sea = 1 + sc.seaRadiusOffset?.() || 0; const r = sw.map((i) => i.pos.length()); return JSON.stringify({ under: sc.creatures.underwater, swimmers: sw.length, shallowest: r.length ? Math.max(...r).toFixed(5) : '', deepest: r.length ? Math.min(...r).toFixed(5) : '', camera: sc.cam.camera.position.length().toFixed(5) }); }));
      await shot('sea-under-' + (night ? 'night' : 'day'));
    }
  } else console.log('no swimmers');
  await b.close().catch(() => {});
})();
