// A world in history, put away and opened again as a visitor opens it (no "&skip": the title screen, a way of
// playing pressed with a real press): it goes on at the pace of history, 25 years a second, as it did when it was
// left. Until decision 295 it did not: the page set the speed it starts at ("100x") after the kept world was
// loaded, the simulation took that for the player's choice to skip ahead and lifted its hold, and a history 541
// years old was 7,500 years older twelve seconds after the visitor had chosen how to play.
//   1. the world is taken to the beginning of its history and run at the pace of history for a while;
//   2. the page is put away (the world is kept then) and opened again: the title screen is up and time stands;
//   3. "Experiment" is pressed: over twenty seconds the world moves no faster than history's pace, and the
//      simulation says that it holds time there;
//   4. the History speed is chosen and the world is then watched hands-off: still no faster than history's pace.
// Usage: node returnpage.cjs
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', Q, [1280, 720]);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(4000);
  await h.warp(62);
  await page.evaluate(() => { __genesis.update({ uiHidden: false, panel: 'none' }); __genesis.setSpeed(3); });
  await pause(8000);
  const sample = () => page.evaluate(() => { const s = __genesis.state; return { year: s.stats.simYear, history: !!s.stats.history, began: s.stats.historyBegan, held: !!s.stats.historyHeld, speed: s.speedIndex, at: performance.now() }; });
  const a0 = await sample(); await pause(10000); const a1 = await sample();
  const paceBefore = (a1.year - a0.year) / ((a1.at - a0.at) / 1000);
  console.log(`1. a world in history (begun in year ${Math.round(a0.began).toLocaleString('en')}), at the pace of history: ${paceBefore.toFixed(1)} years a second`);
  if (!a0.history) wrong('THE WORLD HAS NO HISTORY YET');
  await page.evaluate(() => __genesis.setSpeed(0));
  await pause(1500);
  const left = await sample();
  // (the guided tour of a first visit would hold time as soon as a way of playing is chosen: this visitor has had it)
  await page.evaluate(() => { localStorage.setItem('genesis:toured', '2'); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pause(8000);
  await page.goto('http://localhost:' + (process.env.PORT || 4173) + '/?seed=' + (process.env.SEED || 'amber-reef-101') + '&webgl' + Q);
  await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats, null, { timeout: 300000 });
  const title = await page.waitForFunction(() => !window.__genesis.state.opening && document.querySelectorAll('[class*="_titleMode_"]').length > 0, null, { timeout: 240000 }).then(() => true).catch(() => false);
  await pause(6000);
  const t = await sample();
  console.log(`2. put away at year ${Math.round(left.year).toLocaleString('en')} and opened again: the title screen ${title ? 'up' : 'DID NOT COME'}, the world at year ${Math.round(t.year).toLocaleString('en')}, time ${t.speed === 0 ? 'stands' : 'RUNS at speed ' + t.speed}`);
  if (!title) wrong('NO TITLE SCREEN');
  if (Math.abs(t.year - left.year) > 30) wrong('THE WORLD DID NOT COME BACK AT THE YEAR IT WAS LEFT AT');
  const b = await page.evaluate(() => { const b = [...document.querySelectorAll('[class*="_titleMode_"]')].find((x) => /Experiment/i.test(x.textContent || '')); if (!b) return null; const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
  if (!b) { wrong('NO "Experiment" ON THE TITLE SCREEN'); await h.browser.close(); console.log(`${bad} THINGS WRONG`); return; }
  await page.mouse.click(b.x, b.y);
  await pause(1000);
  const s0 = await sample();
  await pause(20000);
  const s1 = await sample();
  const pace = (s1.year - s0.year) / ((s1.at - s0.at) / 1000), since = s1.year - t.year;
  const note = await page.evaluate(() => __genesis.state.notice || '');
  console.log(`3. "Experiment" pressed: the speed shown ${s1.speed}, the simulation ${s1.held ? 'holds time at the pace of history' : s1.speed <= 3 ? 'runs at the speed shown' : 'DOES NOT HOLD TIME'}; over twenty seconds ${pace.toFixed(1)} years a second; ${Math.round(since).toLocaleString('en')} years since the page was opened`);
  if (s1.speed === 0) wrong('TIME STANDS AFTER A WAY OF PLAYING IS CHOSEN (something holds it: the check cannot tell the pace)');
  else if (pace > 40) wrong(`THE WORLD THAT CAME BACK RUNS AT ${Math.round(pace)} YEARS A SECOND, NOT AT THE PACE OF HISTORY`);
  if (s1.speed > 3 && !s1.held) wrong('A WORLD IN HISTORY CAME BACK WITH ITS HOLD ON TIME LIFTED');
  if (since > 1500) wrong(`${Math.round(since)} YEARS OF HISTORY PASSED IN HALF A MINUTE`);
  // ---- 4. the same world watched hands-off: the History speed chosen, then "Hands-off" (the mode sends an empty
  // planet on at "1000x", which before history is what it is for: a world in history it sent on too, and a history
  // was gone in seconds)
  await page.evaluate(() => { const g = __genesis; g.actions.setSpeed(3); });
  await pause(1500);
  await page.evaluate(() => __genesis.actions.setMode('watch'));
  await pause(1000);
  const w0 = await sample();
  // (half a minute: at "1000x" one step of the simulation is ten thousand years of history and takes it a long
  // while here, during which the year shown stands still; the speed shown and the hold tell at once)
  await pause(30000);
  const w1 = await sample();
  const paceW = (w1.year - w0.year) / ((w1.at - w0.at) / 1000);
  console.log(`4. the History speed chosen, then "Hands-off": the speed shown ${w1.speed}${w1.speed > 3 ? (w1.held ? ', held at the pace of history' : ', NOT HELD') : ''}; over half a minute ${paceW.toFixed(1)} years a second`);
  if (w1.speed > 3 && !w1.held) wrong('HANDS-OFF LIFTS THE HOLD ON A WORLD IN HISTORY');
  if (paceW > 40) wrong(`HANDS-OFF SENDS A WORLD IN HISTORY ON AT ${Math.round(paceW)} YEARS A SECOND`);
  if (w1.speed === 0) wrong('TIME STANDS IN HANDS-OFF');
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'A WORLD IN HISTORY COMES BACK AT THE PACE OF HISTORY' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
