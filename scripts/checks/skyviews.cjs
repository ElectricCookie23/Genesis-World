// The works in the sky, forced on over a fresh world: the other planets, the collectors by the star, wreckage in
// orbit, and the dark world passing.   node scripts/checks/skyviews.cjs <outdir>   (the built game on port 5204, or PORT=...)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 720, height: 460 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[error]', m.text().slice(0, 240)); });
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?seed=amber-reef-101&skip&fresh&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.cosmos, null, { timeout: 300000 });
  await wait(6000);
  console.log('bodies', await p.evaluate(() => JSON.stringify(__genesis.state.cosmos.bodies.map((b) => [b.name, b.kind, b.au, +b.period.toFixed(2), +b.size.toFixed(2)]))));
  const hold = (fn) => p.evaluate(fn);
  await hold(() => { const g = __genesis, sc = g.scene; g.update({ hintStep: 99, uiHidden: true, panel: 'none' }); g.setSpeed(0); sc.daySpeed = 0; sc.cam.autoOrbit = 0;
    // (whatever the page reports from here on, the sky is given everything at full)
    const real = sc.setSkyWorks.bind(sc); sc.setSkyWorks = () => { const c = g.state.cosmos; real(c.au, c.bodies, true, 0.04, 1, true); }; sc.setSkyWorks(); });
  const shot = async (name) => { await p.screenshot({ path: out + '/' + name + '.png', timeout: 240000 }).catch((e) => console.log('shot failed', String(e).slice(0, 80))); console.log(name); };
  // from orbit, the night side toward us: the planets and the wreckage
  await hold(() => { const sc = __genesis.scene; sc.dayAngle = 3.3; sc.cam.setImmediate(0, 0.1, 2.6); });
  await wait(12000); await shot('sky-orbit-night');
  // the star itself in view: the camera turned to it from the ground at dusk
  await hold(() => { const sc = __genesis.scene; const G = sc.vegetation.grid; sc.dayAngle = 1.35; sc.cam.setImmediate(0, 0.0, 0.02); const s = sc.sunDirection(); sc.cam.faceToward(Math.atan2(s.z, s.x), Math.asin(s.y), -1.1); });
  await wait(12000); await shot('sky-star-ground');
  console.log('sun', await p.evaluate(() => { const sc = __genesis.scene; const v = sc.sunDirection().clone().multiplyScalar(8).project(sc.cam.camera); return [v.x.toFixed(2), v.y.toFixed(2), v.z.toFixed(2)].join(' '); }));
  // the collectors, drawn for the check round a point of the sky beside the planet instead of round the star
  await hold(() => { const sc = __genesis.scene; sc.dayAngle = 2.2; sc.cam.setImmediate(0, 0.1, 2.6); });
  await wait(4000);
  await hold(() => { const sc = __genesis.scene, e = sc.cam.camera.matrixWorld.elements; const d = sc.cam.camera.position.clone().set(-e[8] + e[0] * 0.75, -e[9] + e[1] * 0.75, -e[10] + e[2] * 0.75).normalize(); sc.skyworks.swarmAt = d; });
  await wait(8000); await shot('sky-collectors');
  await hold(() => { __genesis.scene.skyworks.swarmAt = null; });
  // the dark world, half-way across
  await hold(() => { const sc = __genesis.scene; sc.dayAngle = 2.2; sc.cam.setImmediate(0, 0.1, 2.6); });
  await wait(3000);
  await hold(() => __genesis.scene.showRogue(40));
  await wait(11000); await shot('sky-rogue-a');
  console.log('rogue', await p.evaluate(() => { const sc = __genesis.scene, r = sc.skyworks.rogue; const v = r.position.clone().project(sc.cam.camera); return [r.visible, v.x.toFixed(2), v.y.toFixed(2), v.z.toFixed(3), r.scale.x.toFixed(2)].join(' '); }));
  await wait(9000); await shot('sky-rogue-b');
  await b.close().catch(() => {});
})();
