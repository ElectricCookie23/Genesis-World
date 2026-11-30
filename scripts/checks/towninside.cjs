// Low over the middle of a made-up town on a fresh world: is the view ever from inside a building?
// node scripts/checks/towninside.cjs <outdir>   (the built game on port 5204, or PORT=...)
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
  await wait(9000);
  const at = await p.evaluate(() => {
    const g = __genesis, sc = g.scene, G = sc.vegetation.grid;
    g.update({ hintStep: 99, uiHidden: true, panel: 'none' }); g.setSpeed(0);
    const elev = sc.planet.elevation, sea = g.state.stats.seaLevel;
    let cell = -1;
    for (let i = 0; i < G.count && cell < 0; i += 13) if (elev[i] > sea + 0.2 && elev[i] < sea + 0.8 && Math.abs(G.lat[i]) < 0.5) cell = i;
    const st = { id: 9003, name: 'Test', cell, species: 0, pop: 300, tech: 0.9, founded: 0, lore: -1, eventId: -1, ruined: -1, nation: 1, farms: true };
    sc.setSettlements([st], []); g.state.settlements = [st];
    return [G.lon[cell], G.lat[cell]];
  });
  for (const [dist, tilt, name] of [[0.006, -0.4, 'ti-0.006'], [0.0025, -0.5, 'ti-0.0025'], [0.0015, -0.7, 'ti-0.0015']]) {
    await p.evaluate(([lon, lat, dist, tilt]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - 0.5; sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, dist); sc.cam.tiltTo(tilt); }, [at[0], at[1], dist, tilt]);
    await wait(13000);
    await p.screenshot({ path: out + '/' + name + '.png', timeout: 240000 }).catch((e) => console.log('shot failed', String(e).slice(0, 80)));
    console.log(name);
  }
  await b.close().catch(() => {});
})();
