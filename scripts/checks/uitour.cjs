// The interface as a player meets it, at a laptop's size: the bar, the first hints, each main panel, an animal's card.
// node scripts/checks/uitour.cjs <outdir> [age]   (the built game with worlds/ beside it, PORT=... or 5204)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2], age = process.argv[3] || 'sails';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  // (the 3D picture is kept small from the first moment: arriving in an age flies down to a city, and drawing a city
  // at full window size in the software renderer can stall the page long enough to lose the connection to it)
  await p.addInitScript(() => { setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) { /* not yet */ } }, 200); });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?age=${age}&skip&fresh&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats && window.__genesis.state.stats.simYear > 1e6, null, { timeout: 300000 });
  await p.waitForFunction(() => (__genesis.state.settlements || []).length > 0, null, { timeout: 120000 }).catch(() => {});
  // (arriving in an age flies down to its greatest city; the tour looks at the panels from orbit, where the software
  // renderer is quick enough)
  await wait(9000);
  await p.evaluate(() => { const sc = __genesis.scene; sc.cam.setImmediate(0.6, 0.3, 2.5); });
  await p.evaluate(() => { window.__small = setInterval(() => __genesis.scene.renderer.setSize(320, 190, false), 500); __genesis.actions.dismissWelcome(); });
  const keepUi = () => p.evaluate(() => { window.__keep = window.__keep || setInterval(() => __genesis.update({ uiHidden: false }), 300); });
  await keepUi();
  const shot = async (name) => { await wait(2500); await p.screenshot({ path: `${out}/ui-${name}.png`, timeout: 240000 }).catch(() => {}); console.log(name); };
  await shot('00-arrival');
  for (const panel of ['ages', 'chronicle', 'tree', 'guide', 'peoples', 'archive', 'ground', 'tools', 'settings', 'help']) {
    await p.evaluate((panel) => __genesis.update({ panel }), panel);
    await shot('panel-' + panel);
  }
  await p.evaluate(() => __genesis.update({ panel: 'none' }));
  // an animal's card: the most numerous land species
  await p.evaluate(() => { const g = __genesis; const sp = [...g.state.species.values()].filter((x) => x.extinctYear < 0).sort((a, b) => b.pop - a.pop)[0]; if (sp) g.update({ selectedSpecies: sp.id }); });
  await shot('species-card');
  await b.close().catch(() => {});
})();
