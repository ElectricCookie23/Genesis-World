// The interface as a player meets it, at a laptop's size: the bar, the first hints, each main panel, an animal's card.
// node scripts/checks/uitour.cjs <outdir> [age]   (the built game with worlds/ beside it, PORT=... or 5204)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2], age = process.argv[3] || 'sails';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 5204}/?age=${age}&skip&webgl&noadapt&dsize=128&esize=128&eiter=40`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats && window.__genesis.state.stats.simYear > 1e6, null, { timeout: 300000 });
  await p.waitForFunction(() => (__genesis.state.settlements || []).length > 0, null, { timeout: 120000 }).catch(() => {});
  await wait(6000);
  await p.evaluate(() => __genesis.scene.renderer.setSize(640, 380, false));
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
