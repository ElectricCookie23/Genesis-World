// The chronicle, read back. Its list holds the newest 160 entries ("Everything") or the newest 220 great ones, and
// in a living history that is the last hundred years or so of a world; some thousand years after a history has
// closed it is ships and weather, and the wars, and everything else the peoples did, could not be reached at all:
// the mission's "In the chronicle, find a war" could not be done (found by the play check, 2026-12-06). The list's
// foot now has a button that takes it twice as far back each time. Here, on a phone:
//   1. the world is run to its last age and on, until no war is among the newest 160 entries nor the newest 220
//      great ones (the state the play was stopped by), or for a quarter of an hour;
//   2. the chronicle is opened by its button; the foot's button is pressed, by real presses, until a row of a war is
//      in the list (at most twelve times); the list grows each time and its newest entry stays first;
//   3. the war's row is pressed: the panel of causes opens on a war;
//   4. the same under "Great events"; and changing what is listed sets the list back to its first length.
// Usage: node chronicleback.cjs <out dir>
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', [390, 844]);
  const page = h.page;
  const pause = (ms) => page.waitForTimeout(ms);
  const WAR = ['war', 'civil-war', 'world-war'];
  const state = () => page.evaluate((WAR) => { const s = __genesis.state, ev = s.events, ch = s.chronicle; const isWar = (id) => ev[id] && WAR.includes(ev[id].type); const wars = ch.filter(isWar); return { year: Math.round(s.stats.simYear), top: s.stats.topEra, towns: s.stats.settlements, live: !!s.stats.history, chronicle: ch.length, wars: wars.length, inAll: ch.slice(-160).filter(isWar).length, inGreat: ch.filter((id) => ev[id] && ev[id].importance >= 2).slice(-220).filter(isWar).length, lastWarAgo: wars.length ? Math.round(s.stats.simYear - ev[wars[wars.length - 1]].simYear) : -1, lastWarBack: wars.length ? ch.length - 1 - ch.lastIndexOf(wars[wars.length - 1]) : -1 }; }, WAR);
  const tapOn = async (sel, nth = 0) => {
    const at = await page.evaluate(async ({ sel, nth }) => { const el = document.querySelectorAll(sel)[nth]; if (!el) return null; el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t) || t.contains(el)) ? { x, y } : { under: t ? t.tagName.toLowerCase() : 'nothing' }; }, { sel, nth });
    if (!at || at.under) return at ? `under ${at.under}` : 'not on the page';
    await page.touchscreen.tap(at.x, at.y).catch(() => page.mouse.click(at.x, at.y));
    await pause(1200);
    return '';
  };
  const list = () => page.evaluate((WAR) => { const rows = [...document.querySelectorAll('[class*="logRow"]')]; return { rows: rows.length, war: rows.findIndex((el) => WAR.includes(el.getAttribute('data-kind') || '')), first: rows[0] ? (rows[0].textContent || '').trim().slice(0, 50) : '', more: !!document.querySelector('[data-more="chronicle"]') }; }, WAR);

  // 1. to the last age, and on until the wars are out of the list
  await pause(4000);
  await page.evaluate(() => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(9); });
  let t0 = Date.now();
  for (;;) { await pause(8000); const sk = await page.evaluate(() => { const s = __genesis.state.stats; return s ? (s.skipTo ?? null) : 0; }); if (sk === null || Date.now() - t0 > 25 * 60000) break; }
  let st = await state();
  console.log(`1. at the last age after ${((Date.now() - t0) / 60000).toFixed(1)} minutes: year ${st.year.toLocaleString('en')}, ${st.towns} towns, ${st.chronicle} entries, ${st.wars} wars; among the newest 160: ${st.inAll}, among the newest 220 great: ${st.inGreat}`);
  await page.evaluate(() => { const g = __genesis; g.actions.setSlowOnEvents(false); g.setSpeed(6); });
  t0 = Date.now();
  for (;;) { await pause(10000); await page.evaluate(() => { const g = __genesis; if (g.state.catastrophe) g.update({ catastrophe: null }); if (g.state.visit) g.actions.answerVisit(''); if (g.state.speedIndex !== 6) g.setSpeed(6); }); st = await state(); if ((st.inAll === 0 && st.inGreat === 0) || Date.now() - t0 > 8 * 60000) break; }
  await page.evaluate(() => __genesis.setSpeed(0));
  await pause(2500);
  st = await state();
  console.log(`   ${((Date.now() - t0) / 60000).toFixed(1)} minutes on at the fastest speed: year ${st.year.toLocaleString('en')}, history ${st.live ? 'live' : 'closed'}, ${st.chronicle} entries, ${st.wars} wars, the last ${st.lastWarAgo.toLocaleString('en')} years ago and ${st.lastWarBack} entries back; among the newest 160: ${st.inAll}, among the newest 220 great: ${st.inGreat}`);
  if (st.inAll > 0 || st.inGreat > 0) console.log('   (the wars never left the list in the time given: the foot\'s button is tried all the same)');

  // 2 to 4. the chronicle, read back under each of its two lists
  await page.evaluate(() => __genesis.update({ panel: 'none', whyEvent: -1, uiHidden: false }));
  let why = await tapOn('[data-rail="chronicle"]');
  if (why) wrong(`THE CHRONICLE'S BUTTON IS ${why.toUpperCase()}`);
  for (const great of [false, true]) {
    const name = great ? 'Great events' : 'Everything';
    if (great) { const k = await page.evaluate(() => [...document.querySelectorAll('[class*="chronicleFilter"] button')].findIndex((x) => /great/i.test(x.textContent || ''))); why = await tapOn('[class*="chronicleFilter"] button', k); if (why) { wrong(`"Great events" IS ${why.toUpperCase()}`); continue; } }
    let l = await list();
    const first = l.first, began = l.rows;
    if (great && began > 220) wrong(`CHANGING WHAT IS LISTED DID NOT SET THE LIST BACK (${began} rows)`);
    let presses = 0;
    const t1 = Date.now();
    while (l.war < 0 && l.more && presses < 12) {
      const before = l.rows;
      why = await tapOn('[data-more="chronicle"]');
      if (why) { wrong(`${name}: THE FOOT'S BUTTON IS ${why.toUpperCase()}`); break; }
      presses++;
      l = await list();
      if (l.rows <= before) { wrong(`${name}: A PRESS OF THE FOOT'S BUTTON DID NOT LENGTHEN THE LIST (${before} rows, then ${l.rows})`); break; }
      if (l.first !== first) wrong(`${name}: THE LIST'S FIRST ENTRY CHANGED WHEN IT WAS LENGTHENED`);
    }
    console.log(`${great ? 4 : 2}. "${name}": ${began} rows at first; ${presses} presses of the foot's button in ${((Date.now() - t1) / 1000).toFixed(0)} s, ${l.rows} rows; ${l.war >= 0 ? `a war at row ${l.war + 1}` : 'NO WAR'}${l.more ? '' : '; the list is at its end'}`);
    if (!great && out) await page.screenshot({ path: `${out}/chronicle-back.png`, timeout: 120000 }).catch(() => {});
    if (l.war < 0) { if (st.wars > 0) wrong(`${name}: NO WAR COULD BE REACHED`); continue; }
    const t2 = Date.now();
    why = await tapOn('[class*="logRow"]', l.war);
    if (why) { wrong(`${name}: THE WAR'S ROW IS ${why.toUpperCase()}`); continue; }
    const got = await page.evaluate(() => { const s = __genesis.state; return s.whyEvent >= 0 && s.events[s.whyEvent] ? `${s.events[s.whyEvent].type}: ${s.events[s.whyEvent].title}` : ''; });
    console.log(`${great ? '  ' : '3.'} a press on it traced "${got.slice(0, 70)}" (${((Date.now() - t2) / 1000).toFixed(0)} s)`);
    if (!WAR.some((w) => got.startsWith(w + ':'))) wrong(`${name}: THE PRESS DID NOT TRACE A WAR`);
    await page.evaluate(() => __genesis.update({ whyEvent: -1 }));
    await pause(800);
  }
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'THE CHRONICLE CAN BE READ BACK TO ITS WARS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
