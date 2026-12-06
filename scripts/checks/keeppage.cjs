// The world kept by the browser, beside the mission's record. The mission's record is written at once (a chapter
// done, Insight earned); the world was written every two minutes and only if time was running at that moment. A
// phone takes a hidden page out of memory without asking, and Game mode's cards hold time often: the player came
// back to a mission ahead of its world, or to a world begun again and the mission with it. Now the world is kept
// when the page is hidden and whenever it has moved since it was last kept. Here, in Game mode on a phone:
//   1. time runs for a while and is then held, as a card holds it; the page is hidden half a minute after it was
//      opened: the world in the browser's storage is of the year the page shows;
//   2. the page is opened again: it shows that year, and the mission is where it was;
//   3. time runs and is held again just before the two-minute turn, and the page is not hidden: after the turn the
//      world in storage is of the year the page shows.
// Usage: node keeppage.cjs
const { open } = require('./h.cjs');
const SEED = process.env.SEED || 'amber-reef-101';
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', [390, 844]);
  const page = h.page;
  const stored = () => page.evaluate((seed) => new Promise((res) => {
    const r = indexedDB.open('keyval-store');
    r.onerror = () => res(-2);
    r.onsuccess = () => { try { const q = r.result.transaction('keyval').objectStore('keyval').get(`genesis:auto:${seed}`); q.onsuccess = () => res(q.result ? q.result.simYear : -1); q.onerror = () => res(-2); } catch (e) { res(-1); } };
  }), SEED);
  const shown = () => page.evaluate(() => { const s = __genesis.state; return { year: s.stats ? s.stats.simYear : -1, chapter: s.campaign ? s.campaign.chapter : -1, insight: s.campaign ? Math.round(s.campaign.insight) : -1, mode: s.mode }; });
  const hide = (hidden) => page.evaluate((hidden) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  const run = async (ms) => { await page.evaluate(() => { const g = __genesis; g.update({ campaignCard: '', quiz: null, crisis: null, stuck: null }); g.setSpeed(4); }); await page.waitForTimeout(ms); await page.evaluate(() => __genesis.setSpeed(0)); await page.waitForTimeout(2500); };

  const t0 = Date.now();
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.update({ panel: 'none' }); });
  await page.waitForTimeout(1500);
  await run(15000);
  const a = await shown(), before = await stored();
  await hide(true);
  await page.waitForTimeout(5000);
  const kept = await stored();
  console.log(`1. the page shows year ${Math.round(a.year).toLocaleString('en')} with time held, ${Math.round((Date.now() - t0) / 1000)} s after it opened; in storage before it was hidden: ${before < 0 ? 'no world' : 'year ' + Math.round(before).toLocaleString('en')}; after: ${kept < 0 ? 'no world' : 'year ' + Math.round(kept).toLocaleString('en')}`);
  if (a.year <= 0) wrong('TIME DID NOT RUN');
  if (kept !== a.year) wrong('HIDING THE PAGE DID NOT KEEP THE WORLD AS IT IS SHOWN');
  await hide(false);

  // (the title screen asks again how to play, and the harness answers "Experiment": the mission is chosen again)
  await h.go('&noadapt&dsize=128&esize=128&eiter=60');
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.update({ panel: 'none' }); });
  await page.waitForTimeout(4000);
  const b = await shown();
  console.log(`2. opened again: year ${Math.round(b.year).toLocaleString('en')}, the mission at chapter ${b.chapter + 1} with Insight ${b.insight} (it was chapter ${a.chapter + 1}, Insight ${a.insight})`);
  // (the checks open the page with "&skip", and then time runs behind the title screen until the way to play is
  // chosen: some years on, never back. A player's page holds time there, `finishOpening` in src/main.ts: opened
  // without "&skip" a kept world came back at the very year it was kept and stood still for twenty seconds behind
  // the title screen, measured 2026-12-06.)
  if (b.year < a.year || b.year - a.year > 5000) wrong('THE PAGE CAME BACK AT ANOTHER YEAR');
  if (b.mode !== 'play' || b.chapter !== a.chapter || b.insight < a.insight) wrong('THE MISSION IS NOT WHERE IT WAS');

  // (the turn comes two minutes after the page was opened; time is held from a little before it until after it)
  const t1 = Date.now();
  await run(60000);
  const c = await shown();
  await page.waitForTimeout(Math.max(0, 126000 - (Date.now() - t1)));
  const turn = await stored();
  console.log(`3. the page shows year ${Math.round(c.year).toLocaleString('en')} with time held over the two-minute turn; in storage after it: ${turn < 0 ? 'no world' : 'year ' + Math.round(turn).toLocaleString('en')}`);
  if (c.year <= b.year) wrong('TIME DID NOT RUN');
  if (turn !== c.year) wrong('THE TURN DID NOT KEEP A WORLD THAT HAD MOVED');

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'THE WORLD IS KEPT WITH ITS MISSION' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
