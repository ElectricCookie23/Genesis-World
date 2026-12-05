// Every panel's words, read in the page for the faults a machine makes (the companion of scripts/textscan.ts, which
// reads what the simulation writes; this reads what the page puts together from it): "undefined" and "NaN", a blank
// left unfilled, a count that does not agree with its noun, a word written twice, stray punctuation, "a" before a
// vowel, a long tail of decimals. A world is skipped to a late age, every panel is opened in turn on its largest
// country and town, and each line of each panel is read. Prints every fault once with where it was seen.
// Usage: node textpage.cjs <out dir> [age to skip to, default 6]
const { open } = require('./h.cjs');
const CHECKS = [
  ['undefined, null, NaN or a blank left unfilled', /\bundefined\b|\bnull\b|\bNaN\b|\bInfinity\b|\[object|\{[a-zA-Z_]+\}|\$\{/],
  ['one of something in the plural', /(?<![0-9.,])\b1 (years|days|towns|settlements|countries|ships|wars|reigns|houses|stories|paintings|times|centuries|generations|moons|nations|languages|species|rulers|people|kinds|places|plagues|treaties|battles)\b/],
  ['none or several in the singular', /(?<![0-9.,])\b(0|[2-9]|[1-9][0-9,]+) (year|day|town|settlement|country|ship|war|reign|house|story|painting|century|generation|nation|language|ruler|kind|place|plague|treaty|battle)\b(?! old)/],
  ['a word written twice', /\b(the|a|an|of|in|and|to|its|their|is|was|for|by|on|at|with|from|that|had|has) \1\b/],
  ['stray punctuation', / ,| \.(?![.0-9])|,,|\(\)|, \.|:\.|;\.|\.,| ;/],
  ['"a" before a vowel', /\b[Aa] [aeiou][a-z]+\b(?<!became a [a-z]+)/],
  ['a long tail of decimals', /[0-9]\.[0-9]{4,}/],
  ['a negative count', /(?<![a-zA-Z0-9°(]) -[0-9]+ (years|people|towns)/],
];
(async () => {
  const out = process.argv[2], era = Number(process.argv[3] || 6);
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', [1280, 900]);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
  const t0 = Date.now();
  for (;;) { await h.page.waitForTimeout(8000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? { topEra: s.topEra ?? -1, skipTo: s.skipTo ?? null } : null; }); if (s && s.skipTo === null && s.topEra >= era) break; if (Date.now() - t0 > 25 * 60000) { console.log('gave up waiting for the skip'); break; } }
  await h.page.evaluate(() => __genesis.actions.setSpeed(0));
  await h.page.waitForTimeout(3000);
  const found = new Map();
  let lines = 0;
  // every line of what is on the screen: the open panel scrolled through, so that what is drawn only when seen is read too
  const read = async (name) => {
    await h.page.mouse.move(180 + Math.random() * 30, 300);
    await h.page.waitForTimeout(3500);
    const text = await h.page.evaluate(async () => {
      const parts = new Set();
      const grab = () => { for (const l of document.getElementById('ui').innerText.split('\n')) { const t = l.trim(); if (t.length > 3) parts.add(t); } };
      grab();
      const scrollers = [...document.querySelectorAll('[class*="scroll"]')].filter((x) => x.scrollHeight > x.clientHeight + 20);
      for (const el of scrollers) { for (let y = 0; y < Math.min(el.scrollHeight, 30000); y += Math.max(200, el.clientHeight - 60)) { el.scrollTop = y; await new Promise((r) => setTimeout(r, 120)); grab(); } el.scrollTop = 0; }
      return [...parts];
    });
    lines += text.length;
    for (const line of text) for (const [what, re] of CHECKS) { const m = re.exec(line); if (m) { const key = `${what} | ${line.slice(Math.max(0, m.index - 50), m.index + 60)}`; if (!found.has(key)) found.set(key, name); } }
    console.log(name.padEnd(14), text.length, 'lines');
  };
  const PANELS = ['none', 'ages', 'chronicle', 'tree', 'guide', 'notebook', 'peoples', 'archive', 'ground', 'goals', 'system', 'map', 'settings', 'tools', 'help', 'graphs', 'microscope', 'designer', 'section'];
  const set = (patch) => h.page.evaluate((p) => __genesis.update(p), patch);
  for (const panel of PANELS) { await set({ panel }); await read(panel); }
  const ids = await h.page.evaluate(() => { const g = __genesis, s = g.state; const realm = s.realms.filter((x) => x.ended < 0).sort((a, b) => b.pop - a.pop)[0]; const town = [...s.settlements].filter((x) => x.ruined < 0).sort((a, b) => b.pop - a.pop)[0]; const kind = [...s.species.values()].filter((x) => x.extinctYear < 0).sort((a, b) => b.pop - a.pop)[0]; const evs = s.chronicle.map((id) => s.events[id]).filter(Boolean); const war = evs.filter((e) => e.type === 'war').pop(); const caused = evs.filter((e) => (e.causes || []).length > 0).pop(); return { realm: realm ? realm.id : -1, town: town ? town.id : -1, kind: kind ? kind.id : -1, war: war ? war.id : -1, caused: caused ? caused.id : -1 }; });
  const acts = [
    ['nation', (i) => __genesis.actions.openNation(i.realm)], ['dynasty', (i) => __genesis.actions.openDynasty(i.realm)], ['diplomacy', () => __genesis.actions.openDiplomacy()],
    ['market', () => __genesis.actions.openMarket()], ['legends', () => __genesis.actions.openLegends()], ['gallery', () => __genesis.actions.openGallery()], ['tongues', () => __genesis.actions.openLanguages()],
    ['wars', () => __genesis.actions.openWars()], ['plagues', () => __genesis.actions.openPlagues()], ['great wars', () => __genesis.actions.openGreatWars()],
    ['site', (i) => __genesis.actions.openSite(i.town)], ['museum', (i) => __genesis.actions.openMuseum(i.realm)],
    ['battle', (i) => i.war >= 0 && __genesis.actions.openBattle(i.war)], ['eyewitness', (i) => i.caused >= 0 && __genesis.actions.eyewitness(i.caused)],
    ['species', (i) => { __genesis.update({ panel: 'none' }); __genesis.actions.selectSpecies(i.kind); }], ['why', (i) => __genesis.update({ panel: 'none', selectedSpecies: -1, whyEvent: i.caused })],
    ['article', (i) => { __genesis.update({ whyEvent: -1 }); __genesis.actions.openArticle({ kind: 'nation', id: i.realm }); }], ['article 2', (i) => __genesis.actions.openArticle({ kind: 'place', id: i.town })],
  ];
  // (a view the interface no longer has is said and passed over: the citizen view went with the redesign and ended the reading)
  let gone = 0;
  for (const [name, act] of acts) {
    const err = await h.page.evaluate(`(${act.toString()})(${JSON.stringify(ids)})`).then(() => '', (e) => String(e).split('\n')[0].slice(0, 120));
    if (err) { gone++; console.log(name.padEnd(14), 'COULD NOT BE OPENED:', err); continue; }
    await h.page.waitForTimeout(1500); await read(name);
  }
  console.log(`\n${lines} lines read in ${PANELS.length + acts.length - gone} views; ${found.size} faults${gone ? `; ${gone} VIEWS COULD NOT BE OPENED` : ''}`);
  const by = new Map();
  for (const [key, where] of found) { const [what, text] = key.split(' | '); (by.get(what) ?? by.set(what, []).get(what)).push(`[${where}] ${text}`); }
  for (const [what, list] of by) { console.log(`\n${what}: ${list.length}`); for (const l of list.slice(0, 12)) console.log('  ', l); }
  console.log('\nconsole:', [...new Set(h.log)].filter((x) => !x.includes('ReadPixels')).slice(0, 6).join('\n') || 'clean');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
