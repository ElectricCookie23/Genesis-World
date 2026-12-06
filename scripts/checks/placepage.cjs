// Room to place an experiment on a phone, in Game mode. An experiment is chosen in the Lab and then placed by a
// press on the planet. On a phone the Lab is a sheet over the lower three fifths of the screen and the mission's
// card stands over most of the rest: the whole mission replayed found the planet showing in a margin twelve points
// wide beside the card, and a press there made no experiment (2026-12-06). While an experiment waits to be placed
// the mission's card is now its head alone and no card of the feed comes in. Here, on a phone and a small phone,
// with the mission taken up at its third chapter ("Make land bloom"):
//   1. the Lab open, nothing chosen: how much of the planet can be pressed (points nine apart that nothing lies
//      on), and the most of them within 45 points of one another;
//   2. "Make it bloom" chosen by a real press on its tile: the mission's card is its head, a card of the feed put
//      up now does not show, and there is room for a finger (at least forty such points round one);
//   3. a real press there: an experiment is made, and the mission's card is whole again.
// Usage: node placepage.cjs <out dir>      (SIZES=390x844)
const { open } = require('./h.cjs');
const SIZES = (process.env.SIZES || '390x844,360x640').split(',').map((s) => s.split('x').map(Number));
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of SIZES) {
    const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40&fresh', size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    await pause(5000);
    await page.evaluate((k) => { const seed = new URLSearchParams(location.search).get('seed'); localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter: k, insight: 900, earned: 900, spent: 0, stars: Array(k).fill(2), minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); location.reload(); }, 2).catch(() => {});
    await pause(4000);
    await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && !window.__genesis.state.opening, null, { timeout: 300000 });
    await page.evaluate(() => { const g = __genesis; g.scene.cam.autoOrbit = 0; g.actions.setSlowOnEvents(false); g.actions.setMode('play'); g.update({ panel: 'none' }); });
    await pause(3000);
    await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); g.setSpeed(1); });
    await pause(2000);
    const clear = () => page.evaluate(() => { const g = __genesis, s = g.state; if (s.campaignCard === 'brief') g.actions.campaignBegin(); if (s.campaignCard || s.quiz || s.crisis || s.stuck || s.catastrophe) g.update({ campaignCard: '', quiz: null, crisis: null, stuck: null, catastrophe: null }); });
    const room = () => page.evaluate(() => {
      const g = __genesis, W = innerWidth, H = innerHeight, hits = [];
      for (let y = 70; y < H - 60; y += 9) for (let x = 12; x < W - 12; x += 9) { const t = document.elementFromPoint(x, y); if (!t || t.tagName !== 'CANVAS') continue; let hit = null; try { hit = g.scene.pick(x, y); } catch { hit = null; } if (hit) hits.push({ x, y }); }
      let best = hits[0] || null, most = 0;
      for (const a of hits) { let n = 0; for (const b of hits) if (Math.abs(a.x - b.x) <= 45 && Math.abs(a.y - b.y) <= 45) n++; if (n > most) { most = n; best = a; } }
      const hud = document.querySelector('[class*="campHud"]'), r = hud ? hud.getBoundingClientRect() : null;
      return { free: hits.length, round: most, x: best ? best.x : 0, y: best ? best.y : 0, hud: r ? `${Math.round(r.top)} to ${Math.round(r.bottom)}` : 'not there', tasks: document.querySelectorAll('[class*="fieldList"] li').length, feed: document.querySelectorAll('[class*="feedCard"]').length };
    });
    await clear();
    await page.evaluate(() => __genesis.update({ panel: 'tools' })); await pause(2500);
    const a = await room();
    console.log(`${size.join('x')} 1. the Lab open, nothing chosen: the mission's card from ${a.hud} with ${a.tasks} tasks listed; ${a.free} points of the planet free, at most ${a.round} round one`);

    const tile = await page.evaluate(async () => { const el = [...document.querySelectorAll('button[class*="labTile"]')].find((x) => ((x.querySelector('b') || {}).textContent || '') === 'Make it bloom'); if (!el) return null; el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return { x, y, ok: !!t && (t === el || el.contains(t)), off: el.disabled }; });
    if (!tile || !tile.ok || tile.off) { wrong(`"Make it bloom" CANNOT BE PRESSED IN THE LAB (${JSON.stringify(tile)})`); await h.browser.close(); continue; }
    await page.mouse.click(tile.x, tile.y); await pause(1200);
    const chosen = await page.evaluate(() => __genesis.state.tool);
    await page.evaluate(() => __genesis.update({ feed: [{ key: 'check', kind: 'moment', title: 'A card of the feed', text: 'Put up by the check.', year: 1, eventId: -1, until: performance.now() + 60000 }] }));
    await pause(1200);
    const b = await room();
    console.log(`${size.join('x')} 2. "${chosen}" chosen: the mission's card from ${b.hud} with ${b.tasks} tasks listed; ${b.free} points of the planet free, at most ${b.round} round one (at ${b.x},${b.y}); cards of the feed on the page: ${b.feed}`);
    if (chosen !== 'bloom') wrong('THE PRESS ON THE TILE DID NOT CHOOSE THE EXPERIMENT');
    if (b.tasks > 0) wrong('THE MISSION\'S CARD STILL LISTS ITS TASKS WHILE AN EXPERIMENT WAITS TO BE PLACED');
    if (b.feed > 0) wrong('A CARD OF THE FEED SHOWS WHILE AN EXPERIMENT WAITS TO BE PLACED');
    if (b.round < 40) wrong('THERE IS NO ROOM FOR A FINGER ON THE PLANET');
    if (out) await page.screenshot({ path: `${out}/place-${size[0]}.png`, timeout: 120000 }).catch(() => {});

    const had = await page.evaluate(() => __genesis.state.trials.map((x) => x.key));
    await page.mouse.click(b.x, b.y);
    let made = false;
    for (let n = 0; n < 8 && !made; n++) { await pause(600); made = await page.evaluate((had) => __genesis.state.trials.some((x) => x.tool === 'bloom' && !had.includes(x.key)), had); }
    await page.evaluate(() => __genesis.update({ panel: 'none' })); await pause(1500);
    const c = await room();
    const tool = await page.evaluate(() => __genesis.state.tool);
    console.log(`${size.join('x')} 3. a press on the planet at ${b.x},${b.y}: ${made ? 'an experiment was made' : 'NO EXPERIMENT'}; the experiment chosen now: "${tool}"; the mission's card from ${c.hud} with ${c.tasks} tasks listed`);
    if (!made) wrong('THE PRESS ON THE PLANET MADE NO EXPERIMENT');
    if (!tool && c.tasks < 3) wrong('THE MISSION\'S CARD DID NOT COME BACK WHOLE');
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THERE IS ROOM ON A PHONE TO PLACE AN EXPERIMENT' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
