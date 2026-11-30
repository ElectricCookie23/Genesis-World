// Standing on open ground at eye height, among the plants and animals, and walking a little way.
// node scripts/checks/wildwalk.cjs <outdir>   (the built game on port 5204, or PORT=...)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 720, height: 460 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[error]', m.text().slice(0, 240)); });
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&age=animals&skip&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats && window.__genesis.state.stats.simYear > 1e6, null, { timeout: 300000 });
  await p.waitForFunction(() => [...__genesis.state.species.values()].some((x) => x.extinctYear < 0 && x.land > 0.5 && x.pop > 500), null, { timeout: 240000 });
  const sp = await p.evaluate(() => { const g = __genesis; g.update({ hintStep: 99, uiHidden: true, panel: 'none' }); g.setSpeed(1); const sp = [...g.state.species.values()].filter((x) => x.extinctYear < 0 && x.land > 0.5).sort((a, b) => b.pop - a.pop)[0]; return { uv: g.actions.mapPoint(sp.homeCell) }; });
  const lon = sp.uv[0] * Math.PI * 2 - Math.PI, lat = (0.5 - sp.uv[1]) * Math.PI;
  await p.evaluate(([lon, lat]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - 0.9; sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, 0.02); }, [lon, lat]);
  await wait(15000);
  const shot = async (name) => { await p.screenshot({ path: out + '/' + name + '.png', timeout: 240000 }).catch((e) => console.log('shot failed', String(e).slice(0, 80))); console.log(name, await p.evaluate(() => { const sc = __genesis.scene; return JSON.stringify({ walking: __genesis.state.walking, standing: sc.cam.standing, afoot: +sc.cam.afoot.toFixed(2), dist: +sc.cam.dist.toFixed(5), height: +(sc.cam.camera.position.length() - sc.surfaceRadius(...sc.cam.camera.position.clone().normalize().toArray())).toFixed(5), animals: sc.creatures.individuals.length }); })); };
  await shot('ww-above');
  await p.evaluate(() => __genesis.actions.setWalking(true));
  await wait(16000);
  await shot('ww-standing');
  await p.evaluate(() => __genesis.actions.walkInput(1, 0));
  await wait(12000);
  await p.evaluate(() => __genesis.actions.walkInput(0, 0));
  await wait(6000);
  await shot('ww-walked');
  await b.close().catch(() => {});
})();
