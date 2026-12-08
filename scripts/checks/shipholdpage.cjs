// A ship's card and the hold on history. A world late in its history is held at the pace of history while "100x"
// is shown (the state of every visitor who did not choose another speed). A ship comes, its card slows time to a
// day a second, and when it is answered or let pass the page gives the old speed back. That is the page's doing
// and not the player's choice to skip ahead: afterwards the world must still be held at 25 years a second.
//   1. a world is skipped to an age with ships (ERA, default 8), put away, and opened again as a visitor opens
//      it: it comes back held, "100x" shown;
//   2. time runs until a ship's card comes (five minutes at most);
//   3. "keep still" is pressed with a real press: the card goes, the old speed comes back after it, and over the
//      next twenty seconds the world goes no faster than the pace of history.
// Usage: node shipholdpage.cjs      (ERA=8)
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', Q, [1280, 720]);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(6000);
  await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, Number(process.env.ERA || 8));
  const t0 = Date.now();
  for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
  await page.evaluate(() => { const g = __genesis; g.setSpeed(0); if (g.state.visit) g.actions.answerVisit(''); });
  await pause(3000);
  const sample = () => page.evaluate(() => { const s = __genesis.state; return { year: s.stats.simYear, history: !!s.stats.history, held: !!s.stats.historyHeld, speed: s.speedIndex, visit: s.visit ? s.visit.title : '', back: s.visit ? s.visit.back : -1, at: performance.now() }; });
  const left = await sample();
  await page.evaluate(() => { localStorage.setItem('genesis:toured', '2'); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pause(10000);
  await page.goto('http://localhost:' + (process.env.PORT || 4173) + '/?seed=' + (process.env.SEED || 'amber-reef-101') + '&webgl' + Q);
  await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats, null, { timeout: 300000 });
  await page.waitForFunction(() => !window.__genesis.state.opening && document.querySelectorAll('[class*="_titleMode_"]').length > 0, null, { timeout: 240000 }).catch(() => {});
  await pause(8000);
  const b = await page.evaluate(() => { const b = [...document.querySelectorAll('[class*="_titleMode_"]')].find((x) => /Experiment/i.test(x.textContent || '')); if (!b) return null; const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
  if (!b) { console.log('NO TITLE SCREEN'); await h.browser.close(); process.exit(1); }
  await page.mouse.click(b.x, b.y);
  await pause(2500);
  await page.evaluate(() => __genesis.update({ panel: 'none' }));
  await pause(4000);
  const s0 = await sample();
  console.log(`1. a world left at year ${Math.round(left.year).toLocaleString('en')} and opened again: year ${Math.round(s0.year).toLocaleString('en')}, the speed shown ${s0.speed}, ${s0.held ? 'held at the pace of history' : 'NOT HELD'}`);
  if (!s0.history) wrong('THE WORLD THAT CAME BACK HAS NO HISTORY');
  // (a ship's card may be up already: then the speed shown is a day a second and the card keeps "100x" to give back)
  if (s0.visit ? s0.back !== 4 : s0.speed !== 4 || !s0.held) wrong('THE WORLD DID NOT COME BACK HELD WITH "100x" SHOWN: the check cannot go on as it means to');
  // 2. a ship
  let card = '';
  const tw = Date.now();
  while (Date.now() - tw < 300000) { const s = await sample(); if (s.visit) { card = s.visit; break; } await page.evaluate(() => { const g = __genesis; if (g.state.catastrophe) g.update({ catastrophe: null }); }); await pause(1000); }
  if (!card) { console.log('2. no ship came in five minutes: the check cannot tell'); await h.browser.close(); console.log('NO SHIP CAME'); return; }
  await pause(2500);
  const s1 = await sample();
  console.log(`2. a ship after ${Math.round((Date.now() - tw) / 1000)} s: "${card}"; the speed shown ${s1.speed}`);
  if (s1.speed !== 1) wrong('THE SHIP\'S CARD DID NOT SLOW TIME TO A DAY A SECOND');
  // 3. keep still
  const k = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'keep still'); if (!b) return null; const r = b.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, top = document.elementFromPoint(x, y); return { x, y, onTop: top === b || b.contains(top) }; });
  if (!k || !k.onTop) { wrong('"keep still" CANNOT BE PRESSED'); await page.evaluate(() => __genesis.actions.answerVisit('')); }
  else await page.mouse.click(k.x, k.y);
  await pause(3000);
  const s2 = await sample();
  await pause(20000);
  const s3 = await sample();
  const pace = (s3.year - s2.year) / ((s3.at - s2.at) / 1000);
  console.log(`3. "keep still" pressed: the card ${s2.visit ? 'IS STILL THERE' : 'is gone'}, the speed shown ${s3.speed}, ${s3.held ? 'held at the pace of history' : s3.speed > 3 ? 'NOT HELD' : 'not held'}; over twenty seconds ${pace.toFixed(1)} years a second`);
  if (s3.speed !== 4) wrong('THE OLD SPEED DID NOT COME BACK AFTER THE CARD');
  if (s3.speed > 3 && !s3.held) wrong('A SHIP\'S CARD LIFTED THE HOLD ON HISTORY');
  if (pace > 40) wrong(`AFTER A SHIP'S CARD THE WORLD RUNS AT ${Math.round(pace)} YEARS A SECOND`);
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'A SHIP\'S CARD LEAVES THE HOLD ON HISTORY AS IT WAS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
