// A fire set by hand under a town, seen in the page: a world is skipped to an age with built towns, the Experiments'
// bolt of lightning is put down on the largest town's own place, and within the minute that town should be drawn
// burning (as a fire that starts inside a town is), carry a new fire scar, and have lost people; nothing in the console.
// Usage: node toolfirepage.cjs <out dir> [age to skip to, default 4]
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2], era = Number(process.argv[3] || 4);
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', [900, 600]);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
  const t0 = Date.now();
  for (;;) { await h.page.waitForTimeout(8000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? { topEra: s.topEra ?? -1, skipTo: s.skipTo ?? null } : null; }); if (s && s.skipTo === null && s.topEra >= era) break; if (Date.now() - t0 > 20 * 60000) { console.log('gave up waiting for the skip'); break; } }
  console.log('arrived after', Math.round((Date.now() - t0) / 1000), 's');
  // (time runs at its slowest, so that the town is told of and the fire is not years old when the page hears of it)
  await h.page.evaluate(() => { __genesis.update({ uiHidden: true, panel: 'none' }); __genesis.actions.setSpeed(1); });
  await h.page.waitForTimeout(6000);
  const town = await h.page.evaluate(() => { const g = __genesis; const t = [...g.state.settlements].filter((x) => x.ruined < 0 && x.tech >= 0.3).sort((a, b) => b.pop - a.pop)[0]; if (!t) return null; return { id: t.id, name: t.name, cell: t.cell, pop: t.pop, fires: (t.scars || []).filter((_, i) => i % 5 === 1 && t.scars[i] === 0).length, uv: g.actions.mapPoint(t.cell) }; });
  if (!town) { console.log('no built town to burn'); await h.browser.close(); return; }
  await h.view(town.uv[0] * Math.PI * 2 - Math.PI, (0.5 - town.uv[1]) * Math.PI, 0.02, Math.PI, 0.3);
  await h.page.waitForTimeout(4000);
  const before = await h.page.evaluate(() => __genesis.scene.towns.ablaze);
  console.log('at', town.name, 'burning before:', before);
  await h.page.evaluate((cell) => __genesis.send({ type: 'tool', tool: 'lightning', cell, power: 0.8 }), town.cell);
  let most = 0, after = null;
  for (let i = 0; i < 40; i++) {
    await h.page.waitForTimeout(1500);
    const s = await h.page.evaluate((id) => { const g = __genesis; const t = g.state.settlements.find((x) => x.id === id); return { ablaze: g.scene.towns.ablaze, pop: t ? t.pop : -1, fires: t ? (t.scars || []).filter((_, i) => i % 5 === 1 && t.scars[i] === 0).length : -1 }; }, town.id);
    if (s.ablaze > most) { most = s.ablaze; await h.page.screenshot({ path: `${out}/tool-fire.png`, timeout: 120000 }).catch(() => {}); }
    after = s;
    if (most > 0 && s.ablaze === 0) break;
  }
  console.log(`${town.name}: people ${town.pop.toFixed(1)} to ${after.pop.toFixed(1)}; fire scars ${town.fires} to ${after.fires}; towns drawn burning: before ${before}, at most ${most}, at the end ${after.ablaze}`);
  console.log(most >= 1 && before === 0 && after.ablaze === 0 && after.pop < town.pop && after.fires >= Math.min(5, town.fires + 1) - (town.fires >= 5 ? 5 : 0) ? 'THE TOWN WAS SEEN BURNING' : 'NOT AS EXPECTED');
  console.log([...new Set(h.log)].filter((x) => !x.includes('ReadPixels')).slice(0, 8).join('\n') || 'console clean');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
