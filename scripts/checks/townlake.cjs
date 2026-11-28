// The lake behind a dam (system E16, second pass): a made-up town on a fresh world, without and then with a dam at
// the place beside it. With the dam there should be one lake drawn and five more stretches of wall (the dam), and
// nothing in the console. Takes a picture of each from above, by day.
// Usage: node townlake.cjs <out dir>
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', [900, 600]);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate(() => { const g = __genesis; g.update({ uiHidden: true, hintStep: 9, panel: 'none' }); g.setSpeed(0); });
  await h.page.waitForTimeout(2500);
  const town = await h.page.evaluate(() => {
    const g = __genesis, sc = g.scene;
    const elev = sc.planet.elevation, sea = g.state.stats.seaLevel;
    let cell = -1;
    for (let c = 0; c < elev.length && cell < 0; c += 7) { const [, v] = g.actions.mapPoint(c); if (elev[c] > sea + 0.25 && elev[c] < sea + 1.2 && Math.abs(v - 0.5) < 0.2) cell = c; }
    // the highest place beside it: where a dam would stand
    const grid = sc.towns.grid;
    let dam = -1, top = -1e9;
    for (let j = 0; j < grid.ncount[cell]; j++) { const nb = grid.neighbors[cell * 6 + j]; if (elev[nb] > sea && elev[nb] > top) { top = elev[nb]; dam = nb; } }
    return { cell, dam, uv: g.actions.mapPoint(cell), year: Math.max(g.state.stats.simYear, sc.simYearShown) };
  });
  const lon = town.uv[0] * Math.PI * 2 - Math.PI, lat = (0.5 - town.uv[1]) * Math.PI;
  const counts = [];
  for (const dammed of [false, true]) {
    await h.page.evaluate(({ cell, dam, year, dammed }) => {
      const g = __genesis;
      const st = { id: 1, name: 'Testopolis', cell, species: 0, pop: 300, tech: 0.6, founded: year - 900, lore: -1, eventId: -1, ruined: -1, nation: -1, farms: true, monuments: 0, dam: dammed, damAt: dammed ? dam : undefined };
      g.scene.setSettlements([st], []);
      g.state.settlements = [st];
    }, { ...town, dammed });
    await h.view(lon, lat, 0.03, 0.5, 0.05);
    await new Promise((r) => setTimeout(r, 6000));
    const n = await h.page.evaluate(() => { const t = __genesis.scene.towns; const of = (k) => (t.slots.get(k) ? t.slots.get(k).n : -1); return { lake: of('lake'), wall: of('wall'), house: of('house') }; });
    counts.push(n);
    console.log(dammed ? 'with a dam:' : 'without:', JSON.stringify(n));
    await h.page.screenshot({ path: `${out}/e16-lake-${dammed ? 'dammed' : 'open'}.png`, timeout: 120000 }).catch((e) => console.log('shot failed', String(e).slice(0, 60)));
  }
  // and a closer look at the water itself
  const lake = await h.page.evaluate(() => { const sl = __genesis.scene.towns.slots.get('lake'); const a = sl.iDir.array; return { x: a[0], y: a[1], z: a[2], size: sl.iData.array[0], count: sl.mesh.count }; });
  console.log('lake at', JSON.stringify(lake));
  await h.view(Math.atan2(lake.z, lake.x), Math.asin(lake.y / Math.hypot(lake.x, lake.y, lake.z)), 0.012, 0.5, 0.25);
  await new Promise((r) => setTimeout(r, 5000));
  await h.page.screenshot({ path: `${out}/e16-lake-close.png`, timeout: 120000 }).catch((e) => console.log('shot failed', String(e).slice(0, 60)));
  console.log(counts[0].lake === 0 && counts[1].lake === 1 && counts[1].wall === counts[0].wall + 5 ? 'A LAKE AND ITS DAM' : 'NOT AS EXPECTED');
  console.log([...new Set(h.log)].filter((x) => !x.includes('ReadPixels')).slice(0, 8).join('\n') || 'console clean');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
