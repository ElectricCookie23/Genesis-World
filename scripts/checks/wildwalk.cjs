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
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&age=fields&skip&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats && window.__genesis.state.stats.simYear > 1e6, null, { timeout: 300000 });
  await new Promise((r) => setTimeout(r, 8000));
  // open land: a green cell, away from towns and from the sea
  const sp = await p.evaluate(() => { const g = __genesis, sc = g.scene, c = sc.vegetationCells(), G = sc.vegetation.grid; g.update({ hintStep: 99, uiHidden: true, panel: 'none' }); g.setSpeed(1); const towns = (g.state.settlements || []).map((t) => t.cell); let best = 0, bv = -1; for (let i = 0; i < G.count; i += 3) { if (c.elevation[i] < c.seaLevel + 0.15 || c.elevation[i] > c.seaLevel + 1.2 || Math.abs(G.lat[i]) > 0.6) continue; if (towns.some((t) => Math.abs(G.lon[t] - G.lon[i]) + Math.abs(G.lat[t] - G.lat[i]) < 0.08)) continue; const v = c.vegetation[i]; if (v > bv) { bv = v; best = i; } } return { lon: G.lon[best], lat: G.lat[best] }; });
  const lon = sp.lon, lat = sp.lat;
  await p.evaluate(([lon, lat]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - 0.9; sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, 0.02); }, [lon, lat]);
  await wait(15000);
  const shot = async (name) => { await p.screenshot({ path: out + '/' + name + '.png', timeout: 240000 }).catch((e) => console.log('shot failed', String(e).slice(0, 80))); console.log(name, await p.evaluate(() => { const sc = __genesis.scene; return JSON.stringify({ walking: __genesis.state.walking, standing: sc.cam.standing, afoot: +sc.cam.afoot.toFixed(2), dist: +sc.cam.dist.toFixed(5), height: +(sc.cam.camera.position.length() - sc.surfaceRadius(...sc.cam.camera.position.clone().normalize().toArray())).toFixed(5), animals: sc.creatures.individuals.length }); })); };
  await shot('ww-above');
  await p.evaluate(() => __genesis.actions.setWalking(true));
  await wait(16000);
  await shot('ww-standing');
  // Walk 600 steps of a sixtieth of a second each against the real ground, driving the camera directly (the software
  // renderer draws a frame every two seconds, too few to measure by): how far does the eye rise or fall in one step,
  // and how far is it from its own height over the ground under it?
  const r = await p.evaluate(() => { const sc = __genesis.scene, cam = sc.cam; const out = [], over = []; for (let i = 0; i < 600; i++) { cam.walk(cam.dist * 0.75 / 60, 0); cam.update(1 / 60); const c = cam.camera.position, len = c.length(); out.push(len); over.push(len - sc.surfaceRadius(c.x / len, c.y / len, c.z / len)); } const steps = out.slice(1).map((x, i) => Math.abs(x - out[i])); const g = []; for (let i = 0; i < 600; i++) { const c = cam.camera.position; } return { maxStep: Math.max(...steps), meanStep: steps.reduce((a, b) => a + b, 0) / steps.length, lowest: Math.min(...over), highest: Math.max(...over), eye: cam.eye }; });
  console.log('walk of 10 s:', JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +(v * 1e5).toFixed(2)]))), '(all in 1e-5 planet radii)');
  // the same walk with the camera reading the raw ground at one point, as before this change, for comparison
  await wait(6000);
  await shot('ww-walked');
  await b.close().catch(() => {});
})();
