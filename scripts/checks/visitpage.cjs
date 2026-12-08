// The question of a ship from another world ("What do they do?"). Ships come every century or so of a people's
// time in space, and at the pace of history that is one every few seconds: each asked its question, slowed time to
// a year a second and covered the lower half of a phone, fifteen times in thirteen minutes of the mission's last
// chapters; in Watch mode, where no one answers, each held time for three quarters of a minute. Now the player is
// asked at most once in three minutes, counted from the last answer, and not at all in Watch mode (decision 271).
// Here, in a world skipped to its last age, on a phone:
//   1. Experiment mode at the pace of history for six and a half minutes, every question answered at once by a
//      real press of "keep still": the ships that came are counted from the chronicle and the questions from the
//      screen; no two questions are less than three minutes apart, and more ships came than asked;
//   2. Watch mode for a minute and a half at the same pace: ships come, no question is put, and time is never
//      slowed for one.
// Usage: node visitpage.cjs      (ERA=9, MINUTES=6.5)
process.env.TOUCH = '1';
const { open } = require('./h.cjs');
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const era = Number(process.env.ERA || 9), LONG = Number(process.env.MINUTES || 6.5) * 60000;
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', [390, 844]);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(4000);
  await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
  const from = Date.now();
  for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? { top: s.topEra ?? -1, skip: s.skipTo ?? null } : null; }); if ((st && st.skip === null) || Date.now() - from > 40 * 60000) { console.log(`skipped to age ${st ? st.top : '?'} in ${((Date.now() - from) / 60000).toFixed(1)} minutes`); break; } }
  const ships = (since) => page.evaluate((since) => __genesis.state.events.filter((e) => e && e.type === 'visitors' && e.id >= since).length, since);
  const mark = () => page.evaluate(() => __genesis.state.events.length);
  const now = () => page.evaluate(() => { const s = __genesis.state; return { visit: s.visit ? s.visit.title : '', speed: s.speedIndex, year: s.stats ? Math.round(s.stats.simYear) : 0, live: s.stats ? !!s.stats.history : false, towns: s.stats ? s.stats.settlements : 0 }; });
  // (the pace of history, the fourth speed: a people's time in space goes on only in a history watched as it happens,
  // and at the faster speeds no ship comes)
  const go = () => page.evaluate(() => { const g = __genesis; g.update({ catastrophe: null, panel: 'none' }); if (g.state.speedIndex !== 3 && !g.state.visit) g.setSpeed(3); });

  // 1. asked, and how often
  let m0 = await mark(), t0 = Date.now(), y0 = (await now()).year;
  const asked = [];
  await go();
  while (Date.now() - t0 < LONG) {
    const s = await now();
    if (s.visit) {
      asked.push(Date.now() - t0);
      const b = await page.evaluate(() => { const el = [...document.querySelectorAll('[role="dialog"] button')].find((x) => /keep still/i.test(x.textContent || '')); if (!el) return null; const r = el.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)) ? { x, y } : null; });
      if (b) await page.touchscreen.tap(b.x, b.y); else { wrong('"keep still" CANNOT BE PRESSED ON THE SHIP\'S CARD'); await page.evaluate(() => __genesis.actions.answerVisit('')); }
      await pause(1500);
      if ((await now()).visit) { wrong('THE PRESS DID NOT PUT THE CARD AWAY'); await page.evaluate(() => __genesis.actions.answerVisit('')); }
    }
    await go(); await pause(1000);
  }
  let s = await now();
  const came = await ships(m0);
  const gaps = asked.slice(1).map((t, i) => Math.round((t - asked[i]) / 1000));
  console.log(`1. Experiment mode, ${(LONG / 60000).toFixed(1)} minutes at the pace of history, ${(s.year - y0).toLocaleString('en')} years (${s.towns} towns, history ${s.live ? 'live' : 'closed'}): ${came} ships came, ${asked.length} asked their question (at ${asked.map((t) => Math.round(t / 1000) + ' s').join(', ') || 'no time'})${gaps.length ? '; between questions: ' + gaps.join(', ') + ' s' : ''}`);
  if (came < 3) console.log('   (fewer than three ships came: the world gave too little to judge by; try another ERA or SEED)');
  if (asked.length === 0 && came > 0) wrong('SHIPS CAME AND NONE ASKED');
  if (gaps.some((g) => g < 178)) wrong('TWO QUESTIONS LESS THAN THREE MINUTES APART');
  if (came >= 3 && asked.length >= came) wrong('EVERY SHIP STILL ASKS');

  // 2. only watching
  // (the pace of history is chosen in the same breath as the mode: Watch mode begins at its sixth speed, and a
  // moment of that runs a world past the end of its history, after which no ship comes)
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('watch'); g.setSpeed(3); g.update({ panel: 'none' }); });
  await pause(2500);
  m0 = await mark(); t0 = Date.now(); y0 = (await now()).year;
  let cards = 0, slowed = 0;
  while (Date.now() - t0 < 90000) { s = await now(); if (s.visit) cards++; if (s.speed === 1) slowed++; await pause(1000); }
  s = await now();
  const came2 = await ships(m0);
  console.log(`2. Watch mode, a minute and a half, ${(s.year - y0).toLocaleString('en')} years: ${came2} ships came; a question was on the screen at ${cards} of the looks, time was at a year a second at ${slowed}`);
  if (cards > 0) wrong('A QUESTION WAS PUT TO SOMEONE WHO IS ONLY WATCHING');
  if (slowed > 0) wrong('TIME WAS SLOWED IN WATCH MODE');
  if (came2 === 0) console.log('   (no ship came in that time: nothing to judge by)');
  if (s.year - y0 < 200) wrong('TIME HARDLY RAN IN WATCH MODE');

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'A SHIP ASKS ITS QUESTION NOW AND THEN, AND NEVER OF SOMEONE ONLY WATCHING' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
