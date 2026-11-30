// Begin in an age of the ready-made world: does it open, how long does it take, and what does its greatest city look like?
// node scripts/checks/agespage.cjs <outdir> [age key ...]   (the built game with `worlds/` beside it, on port 5204 or PORT=...)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2], ages = process.argv.slice(3).length ? process.argv.slice(3) : ['beyond'];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const age of ages) {
    const p = await b.newPage({ viewport: { width: 720, height: 460 } });
    p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 240)); });
    const t0 = Date.now();
    await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&age=${age}&skip&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
    await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats && window.__genesis.state.stats.simYear > 1e6, null, { timeout: 300000 });
    console.log(age, 'open after', ((Date.now() - t0) / 1000).toFixed(1), 's');
    // (the lists of towns and species come a moment after the world itself)
    await p.waitForFunction(() => (__genesis.state.settlements || []).some((t) => t.ruined < 0) || __genesis.state.species.size > 5, null, { timeout: 120000 }).catch(() => {});
    await wait(5000);
    const town = await p.evaluate(() => { const g = __genesis, sc = g.scene, s = g.state.stats; g.update({ hintStep: 99, uiHidden: true, panel: 'none' }); const speed = g.state.speedIndex; g.setSpeed(0); const live = (g.state.settlements || []).filter((t) => t.ruined < 0).sort((a, b) => b.pop - a.pop); const st = live[0]; const G = sc.vegetation.grid; return { year: (s.simYear / 1e6).toFixed(3), topEra: s.topEra, towns: live.length, species: g.state.species.size, big: st ? { name: st.name, pop: Math.round(st.pop), tech: +st.tech.toFixed(2), lon: G.lon[st.cell], lat: G.lat[st.cell] } : null, ready: g.state.ready ? g.state.ready.ages.length : 0, speed }; });
    console.log(age, JSON.stringify(town));
    if (town.big) for (const [dist, tag] of [[0.03, 'far'], [0.009, 'near']]) {
      await p.evaluate(([lon, lat, dist]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - 0.5; sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, dist); sc.cam.tiltTo(-0.35); }, [town.big.lon, town.big.lat, dist]);
      await wait(14000);
      await p.screenshot({ path: `${out}/ages-${age}-${tag}.png`, timeout: 240000 }).catch(() => {});
    }
    await p.close();
  }
  await b.close().catch(() => {});
})();
