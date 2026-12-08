// A world emptied of life, in the page. A player in Experiment mode who throws meteor after meteor at a world of
// animals ends every plant and then every animal; the world used to stay dead for ever, "Seed life" did nothing in
// it, and in Game mode the card "Every living thing is gone" and the seed bank bought for it could never come,
// since the page waits for a world that is bare again and no world ever was. Now the sim makes such a world bare
// rock, from which life begins anew (decision 264). Here, on a phone:
//   1. a world is run to its animals, kept, and the mission taken up in it with a seed bank (the record is written
//      to the browser's storage and the page opened again, as a returning player finds it);
//   2. meteors are thrown until nothing lives: the world shows as bare, the chronicle says so, and back in Game
//      mode the seed bank opens: a notice, life seeded, the mission still running;
//   3. green films are grown and killed again: now the card "Every living thing is gone" comes, with its buttons
//      on the screen; a real press of "Start the mission again" puts it away and begins the mission at chapter 1;
//   4. "Seed life" in the bare world: life at once, and the first chapter's objective is met.
// Usage: node emptiedpage.cjs <out dir>
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=128&esize=128&eiter=60';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', Q, [390, 844]);
  const page = h.page;
  const pause = (ms) => page.waitForTimeout(ms);
  const now = () => page.evaluate(() => { const s = __genesis.state, st = s.stats || {}; return { stage: st.stage, kinds: st.livingSpecies, plants: st.plantSpecies, year: st.simYear, mode: s.mode, card: s.campaignCard, chapter: s.campaign ? s.campaign.chapter : -1, failed: s.campaign ? !!s.campaign.failed : false, used: s.campaign ? !!s.campaign.seedbankUsed : false, progress: s.campaign ? s.campaign.progress : -1, notice: s.notice || '', alert: !!s.catastrophe }; });
  const told = () => page.evaluate(() => __genesis.state.events.filter((e) => e && e.type === 'mass-extinction' && e.data && e.data.all === 1).map((e) => e.title));
  const waitFor = async (test, ms, what) => { const t0 = Date.now(); for (;;) { const s = await now(); if (test(s)) return s; if (Date.now() - t0 > ms) { wrong(`NEVER: ${what} (stage ${s.stage}, ${s.kinds} kinds, ${s.plants} plants, card "${s.card}")`); return s; } await pause(1500); } };
  const mode = (m) => page.evaluate((m) => { const g = __genesis; g.actions.setMode(m); g.update({ panel: 'none' }); }, m);
  const fast = (speed = 6) => page.evaluate((speed) => { const g = __genesis; g.update({ campaignCard: '', quiz: null, crisis: null, stuck: null, catastrophe: null }); g.setSpeed(speed); }, speed);
  // (the briefing of a chapter is answered as a player answers it: until then the mission judges nothing)
  const begin = async () => { await pause(2500); await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); }); await pause(1500); };
  const meteors = (n) => page.evaluate((n) => { const g = __genesis; const cells = [...g.state.species.values()].map((s) => s.homeCell).filter((c) => c >= 0); for (let k = 0; k < n; k++) g.send({ type: 'tool', tool: 'meteor', cell: cells.length ? cells[(k * 7) % cells.length] : k * 13, power: 0.8 }); }, n);
  // (thrown in rounds, with some tens of thousands of years between at the fifth speed: at the pace of ages a
  // world is half way back to its animals before the next round; an alert for a dying is put away as a player would)
  const empty = async (what) => {
    await mode('experiment');
    for (let round = 0; round < 12; round++) {
      await meteors(40); await fast(4); await pause(6000);
      const s = await now();
      if (s.stage === 'barren') return s;
    }
    return waitFor((s) => s.stage === 'barren', 60000, `${what}: the world bare again`);
  };

  // 1. to the animals; the world kept; the mission taken up with a seed bank
  await pause(4000);
  await h.warp(40);
  await page.evaluate(() => { const g = __genesis; g.update({ uiHidden: false }); });
  let s = await waitFor((x) => x.stage === 'animals' && x.kinds > 10, 240000, 'a world of animals');
  console.log(`1. a world of animals: year ${(s.year / 1e6).toFixed(1)} million, ${s.kinds} kinds, ${s.plants} plants`);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pause(8000);
  await page.evaluate((year) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); const seed = new URLSearchParams(location.search).get('seed'); localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter: 4, insight: 900, earned: 900, spent: 0, stars: [2, 2, 2, 2], minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: true, year, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: ['seedbank'], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); }, s.year);
  await h.go(Q);
  await pause(3000);
  await mode('play'); await pause(3000);
  s = await now();
  console.log(`   opened again in Game mode: year ${(s.year / 1e6).toFixed(1)} million, ${s.kinds} kinds, the mission at chapter ${s.chapter + 1}`);
  if (s.stage !== 'animals' || s.chapter !== 4) wrong('THE WORLD OR THE MISSION DID NOT COME BACK');

  // 2. nothing lives: bare, told, and the seed bank opens
  s = await empty('the first time');
  const t1 = await told();
  console.log(`2. after the meteors: stage "${s.stage}", ${s.kinds} kinds, ${s.plants} plants; the chronicle: ${t1.length ? '"' + t1.join('", "') + '"' : 'NOTHING'}`);
  if (s.stage !== 'barren') wrong('THE WORLD IS NOT BARE');
  if (t1.length !== 1) wrong('IT IS NOT TOLD ONCE THAT EVERY LIVING THING IS GONE');
  // (the page's own record of the kinds, and the animals it draws: the worker sent both only while the world was
  // one of animals, and the page kept the last kinds as living and their herds on the rock)
  await pause(4000);
  const kept = await page.evaluate(() => { const g = __genesis; return { living: [...g.state.species.values()].filter((x) => x.extinctYear < 0).length, known: g.state.species.size, drawn: g.scene.creatures && g.scene.creatures.individuals ? g.scene.creatures.individuals.length : 0 }; });
  console.log(`   the page's record: ${kept.living} of ${kept.known} kinds living, ${kept.drawn} animals drawn`);
  if (kept.living > 0) wrong('THE PAGE STILL HAS KINDS AS LIVING IN A BARE WORLD');
  if (kept.drawn > 0) wrong('ANIMALS ARE STILL DRAWN IN A BARE WORLD');
  if (out) await page.screenshot({ path: `${out}/emptied-bare.png`, timeout: 120000 }).catch(() => {});
  await page.evaluate(() => __genesis.setSpeed(0));
  await mode('play'); await begin();
  await page.evaluate(() => __genesis.setSpeed(3));
  s = await waitFor((x) => x.used, 30000, 'the seed bank opened');
  const note = s.notice;
  s = await waitFor((x) => x.stage !== 'barren', 60000, 'life after the seed bank');
  console.log(`   back in Game mode: seed bank ${s.used ? 'used' : 'NOT USED'}, stage "${s.stage}", mission ${s.failed ? 'FAILED' : 'running'}, card "${s.card}"; the notice: "${note.slice(0, 90)}"`);
  if (!s.used || s.failed || s.card === 'fail') wrong('THE SEED BANK DID NOT SAVE THE MISSION');

  // 3. green films, killed again: the card
  await mode('experiment');
  await page.evaluate(() => { const g = __genesis; g.send({ type: 'tool', tool: 'life', cell: 0, power: 0.8 }); g.setSpeed(6); });
  s = await waitFor((x) => x.stage === 'algae' && x.plants > 0, 60000, 'green films after "Seed life" among microbes');
  await page.evaluate(() => __genesis.setSpeed(0));
  console.log(`3. seeded again among microbes: stage "${s.stage}", ${s.plants} plants`);
  // (the meteors are aimed at the homes of the kinds the page has on record, living or not)
  s = await empty('the second time');
  if (s.stage !== 'barren') wrong('THE WORLD IS NOT BARE THE SECOND TIME');
  await page.evaluate(() => __genesis.setSpeed(0));
  await mode('play'); await begin();
  await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard !== 'fail') g.setSpeed(3); });
  s = await waitFor((x) => x.card === 'fail', 30000, 'the card "Every living thing is gone"');
  await pause(2500);
  const card = await page.evaluate(() => { const c = document.querySelector('[class*="campCard"]'); if (!c) return null; const bs = [...c.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 2); const again = bs.find((b) => /start the mission again/i.test(b.textContent || '')); const r = again ? again.getBoundingClientRect() : null; const top = r ? document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2) : null; return { title: (c.querySelector('h2') || {}).textContent || '', buttons: bs.map((b) => (b.textContent || '').trim()), x: r ? (r.left + r.right) / 2 : -1, y: r ? (r.top + r.bottom) / 2 : -1, onTop: !!top && !!again && (top === again || again.contains(top)), inside: !!r && r.top >= 0 && r.bottom <= innerHeight }; });
  console.log(`   the second time, seed bank spent: card "${card ? card.title : 'NONE'}"${card ? ', buttons: ' + card.buttons.join(' | ') : ''}`);
  if (out) await page.screenshot({ path: `${out}/emptied-card.png`, timeout: 120000 }).catch(() => {});
  if (!card || !card.onTop || !card.inside) wrong('THE CARD\'S BUTTON TO BEGIN AGAIN CANNOT BE PRESSED');
  else {
    await page.touchscreen.tap(card.x, card.y).catch(() => page.mouse.click(card.x, card.y));
    s = await waitFor((x) => x.card !== 'fail' && !x.failed && x.chapter === 0, 20000, 'the mission begun again at chapter 1');
    console.log(`   pressed "Start the mission again": card "${s.card}", chapter ${s.chapter + 1}, stage "${s.stage}"`);
  }

  // 4. life seeded in the bare world
  await begin();
  await page.evaluate(() => { const g = __genesis; g.send({ type: 'tool', tool: 'life', cell: 0, power: 0.8 }); g.setSpeed(3); });
  s = await waitFor((x) => x.stage === 'microbes', 60000, 'life after "Seed life" in the bare world');
  await pause(3000);
  s = await now();
  console.log(`4. "Seed life" in the bare world: stage "${s.stage}"; the mission at chapter ${s.chapter + 1}, card "${s.card}"`);
  if (s.failed || s.card === 'fail') wrong('THE NEW MISSION FAILED AT ONCE');

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'AN EMPTIED WORLD BEGINS AGAIN, AND THE MISSION WITH IT' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
