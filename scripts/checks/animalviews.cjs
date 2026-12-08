// An animal close up: as we see it, through the warmth and electric senses, and beside the houses of a made-up town.
// node scripts/checks/animalviews.cjs <outdir>   (the built game on port 5204, or PORT=...)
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
  await p.waitForFunction(() => { const s = __genesis.state; return s.stats.simYear > 69e6 && [...s.species.values()].some((x) => x.extinctYear < 0 && x.land > 0.5 && x.pop > 2000); }, null, { timeout: 1500000 });
  await wait(4000);
  const sp = await p.evaluate(() => { const g = __genesis; const sp = [...g.state.species.values()].filter((x) => x.extinctYear < 0 && x.land > 0.5).sort((a, b) => b.pop - a.pop)[0]; g.scene.renderer.setSize(720, 460, false); g.update({ selectedSpecies: -1, panel: 'none', uiHidden: true }); return { id: sp.id, cell: sp.homeCell, uv: g.actions.mapPoint(sp.homeCell) }; });
  const lon = sp.uv[0] * Math.PI * 2 - Math.PI, lat = (0.5 - sp.uv[1]) * Math.PI;
  await p.evaluate(([lon, lat]) => { const sc = __genesis.scene; sc.daySpeed = 0; sc.dayAngle = lon - 1.1; sc.cam.autoOrbit = 0; sc.cam.setImmediate(lon, lat, 0.08); }, [lon, lat]);
  await wait(14000);
  const who = await p.evaluate(() => { const sc = __genesis.scene; const list = sc.creatures.individuals.filter((i) => i.medium === 1); if (!list.length) return null; __genesis.actions.selectCreatureKey(list[0].key); __genesis.actions.followCreature(true); sc.cam.zoomTo(0.012); return { n: list.length, size: list[0].size }; });
  console.log('following', JSON.stringify(who));
  await wait(14000);
  const shot = async (name) => { await p.screenshot({ path: out + '/' + name + '.png', timeout: 240000 }).catch((e) => console.log('shot failed', String(e).slice(0, 80))); console.log(name); };
  await shot('av-plain');
  for (const mode of ['heat', 'electric', 'echo']) {
    await p.evaluate((mode) => { const sc = __genesis.scene; sc.post.setVision({ mode, acuity: 0.4, colour: 0.2, night: 0.6 }); sc.post.setReach(sc.cam.dist); }, mode);
    await wait(9000);
    await shot('av-' + mode);
  }
  await p.evaluate(() => __genesis.scene.post.setVision(null));
  // a made-up town where the animal stands
  const town = await p.evaluate(() => { const g = __genesis, sc = g.scene; const ind = sc.creatures.individuals.find((i) => i.key === sc.following) || sc.creatures.individuals.filter((i) => i.medium === 1)[0]; const cell = sc.cellAt(ind.pos.x / ind.pos.length(), ind.pos.y / ind.pos.length(), ind.pos.z / ind.pos.length()); const st = { id: 9001, name: 'Test', cell, species: 0, pop: 60, tech: 0.5, founded: 0, lore: -1, eventId: -1, ruined: -1, nation: 1, farms: true }; window.__list = [st]; sc.setSettlements([st], []); g.state.settlements = [st]; window.__hold = setInterval(() => { try { sc.creatures.setTowns(window.__list); sc.props.setTowns(window.__list); } catch (e) {} }, 700); return cell; });
  console.log('town at cell', town);
  await wait(16000);
  console.log('scale among the houses', await p.evaluate(() => { const sc = __genesis.scene, c = sc.creatures; const land = c.individuals.filter((i) => i.medium === 1); const f = land.map((i) => c.amongHouses(i.pos.clone().normalize(), 1)); return JSON.stringify({ animals: land.length, least: Math.min(...f).toFixed(2), most: Math.max(...f).toFixed(2), inTown: f.filter((x) => x < 0.5).length }); }));
  await shot('av-town');
  await p.evaluate(() => __genesis.scene.cam.zoomTo(0.03));
  await wait(12000);
  await shot('av-town-far');
  await b.close().catch(() => {});
})();
