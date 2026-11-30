// The same made-up town at every age, from the same place: how different do the ages look?
// node scripts/checks/agesheet.cjs <outdir>   (the built game on port 5204, or PORT=...)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 560, height: 360 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&skip&fresh&webgl&noadapt&dsize=128&esize=128&eiter=40${process.env.SUN ? '&sun=' + process.env.SUN : ''}`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats, null, { timeout: 300000 });
  await wait(9000);
  const at = await p.evaluate(() => { const g = __genesis, sc = g.scene, G = sc.vegetation.grid; g.update({ hintStep: 99, uiHidden: true, panel: 'none' }); g.setSpeed(0); const elev = sc.planet.elevation, sea = g.state.stats.seaLevel; let cell = -1; for (let i = 0; i < G.count && cell < 0; i += 13) if (elev[i] > sea + 0.2 && elev[i] < sea + 0.8 && Math.abs(G.lat[i]) < 0.5) cell = i; window.__cell = cell; return [G.lon[cell], G.lat[cell]]; });
  const ages = JSON.parse(process.argv[3] || '[[0.08,0.4],[0.3,8],[0.5,40],[0.7,120],[0.9,400],[1.05,900],[1.25,2000]]');
  for (const [tech, pop] of ages) {
    await p.evaluate(([tech, pop]) => { const g = __genesis, sc = g.scene; window.__sunOff = (new URLSearchParams(location.search)).get('sun') || 0.5; const st = { id: 9003, name: 'Test', cell: window.__cell, species: 0, pop, tech, founded: 0, lore: -1, eventId: -1, ruined: -1, nation: 1, farms: true }; sc.setSettlements([st], []); g.state.settlements = [st]; }, [tech, pop]);
    for (const [dist, tag] of [[0.03, 'far'], [0.008, 'near']]) {
      await p.evaluate(([lon, lat, dist]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - Number(window.__sunOff || 0.5); sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, dist); sc.cam.tiltTo(-0.35); }, [at[0], at[1], dist]);
      await wait(11000);
      await p.screenshot({ path: `${out}/age-${tech}-${tag}.png`, timeout: 240000 }).catch(() => {});
    }
    console.log('age', tech, 'pop', pop);
  }
  await b.close().catch(() => {});
})();
