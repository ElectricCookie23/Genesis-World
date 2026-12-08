// An animal set down by hand, seen in the page (decision 307): a world is skipped to an age of history, time is put
// at its slowest, and the Experiments' designed animal is released on a town's own ground. The page should be told of
// the new kind with its animals counted: the first the page hears of it, and for the next half minute, its population
// is not 0. (How many of a kind are alive was counted once in a step of the living world, a century and more apart at
// this pace; a kind set down between two counts read "population 0" until the next.) Then a rock from the sky is
// dropped on the same ground, and the kind's population on the page should fall within seconds (decision 310).
// Usage: node releasepage.cjs [age to skip to, default 3]      BASE=<address ending in /> opens the published page
const { open } = require('./h.cjs');
(async () => {
  const era = Number(process.argv[2] || 3);
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', [900, 600]);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
  const t0 = Date.now();
  for (;;) { await h.page.waitForTimeout(8000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? { topEra: s.topEra ?? -1, skipTo: s.skipTo ?? null } : null; }); if (s && s.skipTo === null && s.topEra >= era) break; if (Date.now() - t0 > 20 * 60000) { console.log('gave up waiting for the skip'); await h.browser.close(); process.exit(1); } }
  await h.page.evaluate(() => { __genesis.update({ uiHidden: true, panel: 'none' }); __genesis.actions.setSpeed(1); });
  await h.page.waitForTimeout(6000);
  const start = await h.page.evaluate(() => { const g = __genesis; const t = [...g.state.settlements].filter((x) => x.ruined < 0).sort((a, b) => b.pop - a.pop)[0]; return t ? { cell: t.cell, town: t.name, year: g.state.stats.simYear, kinds: [...g.state.species.keys()] } : null; });
  if (!start) { console.log('no town to set an animal down by'); await h.browser.close(); process.exit(1); }
  const known = new Set(start.kinds);
  await h.page.evaluate((cell) => __genesis.send({ type: 'tool', tool: 'species', cell, genes: Array.from({ length: 96 }, (_, i) => 0.3 + 0.2 * ((i * 7) % 5) / 4) }), start.cell);
  const seen = [];
  for (let i = 0; i < 30; i++) {
    await h.page.waitForTimeout(1000);
    const s = await h.page.evaluate((known) => { const g = __genesis; const fresh = [...g.state.species.values()].filter((x) => !known.includes(x.id) && x.extinctYear < 0); const told = g.state.events ? g.state.events.filter((e) => e.type === 'tool-species').length : -1; return { year: g.state.stats.simYear, told, fresh: fresh.map((x) => ({ id: x.id, name: x.name, pop: x.pop })) }; }, [...known]);
    if (s.fresh.length) seen.push({ at: i + 1, year: s.year, ...s.fresh[s.fresh.length - 1] });
  }
  if (!seen.length) { console.log(`by ${start.town}: the page heard of no new kind in half a minute`); console.log('NOT AS EXPECTED'); await h.browser.close(); process.exit(1); }
  const first = seen[0], none = seen.filter((x) => !(x.pop > 0)).length, last = seen[seen.length - 1];
  console.log(`by ${start.town}, year ${Math.round(start.year).toLocaleString('en-US')}: "${first.name}" first heard of after ${first.at} s with a population of ${Math.round(first.pop).toLocaleString('en-US')}; of ${seen.length} looks in half a minute (${(last.year - start.year).toFixed(1)} years) ${none} read a population of 0; at the end ${Math.round(last.pop).toLocaleString('en-US')}`);
  // and a rock from the sky on the same ground (decision 310): what it takes from the new herds is taken from the
  // kind's population on the page within seconds, not at the living world's next step
  await h.page.evaluate((cell) => __genesis.send({ type: 'tool', tool: 'meteor', cell, power: 1 }), start.cell);
  let struck = null;
  for (let i = 0; i < 20; i++) {
    await h.page.waitForTimeout(1000);
    const p = await h.page.evaluate((id) => { const x = __genesis.state.species.get(id); return x ? { pop: x.pop, gone: x.extinctYear >= 0 } : null; }, last.id);
    if (p && (p.pop < last.pop || p.gone)) { struck = { at: i + 1, ...p }; break; }
  }
  console.log(struck ? `a rock from the sky on the same ground: after ${struck.at} s the page says ${struck.gone ? 'the kind has died out' : 'a population of ' + Math.round(struck.pop).toLocaleString('en-US')} (it was ${Math.round(last.pop).toLocaleString('en-US')})` : `a rock from the sky on the same ground: for 20 s the page went on saying a population of ${Math.round(last.pop).toLocaleString('en-US')}`);
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  console.log(errors.slice(0, 8).join('\n') || 'console clean');
  const ok = first.pop > 0 && none === 0 && !!struck;
  console.log(ok ? 'AN ANIMAL SET DOWN IS COUNTED AT ONCE, AND WHAT IS TAKEN FROM IT TOO' : !(first.pop > 0 && none === 0) ? 'AN ANIMAL SET DOWN READS A POPULATION OF 0' : 'WHAT A ROCK FROM THE SKY TOOK IS NOT TAKEN FROM THE COUNT');
  await h.browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
