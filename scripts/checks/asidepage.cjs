// A task whose subject is not in the world stands aside (decision 275). Fast time is locked until a chapter's tasks
// are done, so a task that cannot be done locked it for good: the whole mission replayed on a phone stopped at
// chapter 8's "Open a country", in a world whose people had gone from 958 towns and 24 countries to 2 towns and no
// country while the first two tasks were done (2026-12-06). Here, on a phone, the mission is taken up at chapter 8
// in a world that has no people yet (the record written to the browser's storage, as a returning player has it):
//   1. after a quarter of a minute the card shows "See the borders" as the task to do, and the two that need a war and a country with a stroke
//      for a number; fast time is locked, and a fast speed asked for is refused;
//   2. the map is opened: the task is ticked, the card says the fieldwork is done, the lock is off the speeds and
//      a fast speed is taken; the chapter is still open (its objective is not reached);
//   3. the world is skipped on to its nations (in Experiment mode, as the checks do) and the mission looked at
//      again: nothing stands aside, "Trace a war" is the task to do, and fast time is locked again.
// Usage: node asidepage.cjs <out dir>
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', Q + '&fresh', [390, 844]);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(5000);
  await page.evaluate((k) => { const seed = new URLSearchParams(location.search).get('seed'); localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter: k, insight: 900, earned: 900, spent: 0, stars: Array(k).fill(2), minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); location.reload(); }, 7).catch(() => {});
  await pause(4000);
  await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && !window.__genesis.state.opening, null, { timeout: 300000 });
  await page.evaluate(() => { const g = __genesis; g.scene.cam.autoOrbit = 0; g.actions.setSlowOnEvents(false); g.actions.setMode('play'); g.update({ panel: 'none' }); });
  await pause(3000);
  await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); });
  await pause(2500);
  // (a task stands aside once what it needs has been missing for a quarter of a minute: a page just opened has its
  // mission before it has its countries)
  const early = await page.evaluate(() => (__genesis.state.campaign.tasksAside || []).length);
  await pause(16000);
  const now = () => page.evaluate(() => {
    const g = __genesis, s = g.state, c = s.campaign || {}, st = s.stats || {};
    const rows = [...document.querySelectorAll('[class*="fieldList"] li')].map((li) => ({ no: (li.querySelector('[class*="fieldNo"]') || {}).textContent || '', title: (li.querySelector('b') || {}).textContent || '', aside: li.hasAttribute('data-aside'), open: !!li.querySelector('[class*="fieldShow"]') }));
    return { chapter: c.chapter, done: c.tasksDone || [], aside: c.tasksAside || [], locked: !!c.locked, card: s.campaignCard, speed: s.speedIndex, rows, foot: ((document.querySelector('[class*="fieldOpen"]') || document.querySelector('[class*="fieldLock"]') || {}).textContent || '').trim(), marks: document.querySelectorAll('[class*="speeds"] [class*="lockMark"]').length, towns: st.settlements || 0, nations: s.nations.length, stage: st.stage, year: Math.round(st.simYear || 0) };
  });
  const list = (s) => s.rows.map((r) => `${r.no} ${r.title}${r.open ? ' (open)' : ''}`).join(' | ');
  const ask = async (i) => { await page.evaluate((i) => __genesis.setSpeed(i), i); await pause(700); return (await now()).speed; };

  // 1. a world with no people: two tasks stand aside
  let s = await now();
  console.log(`1. chapter ${s.chapter + 1} in a world at "${s.stage}", ${s.towns} towns, ${s.nations} countries: ${list(s)}; aside: ${s.aside.join(', ') || 'none'}; fast time ${s.locked ? 'locked' : 'open'} (${s.marks} locks on the speeds)`);
  if (s.chapter !== 7) wrong('THE MISSION WAS NOT TAKEN UP AT CHAPTER 8');
  if (early) wrong('A TASK STOOD ASIDE WITHIN SECONDS OF THE PAGE OPENING');
  if (s.aside.join() !== 'nations-war,nations-one') wrong('THE TASKS THAT NEED A WAR AND A COUNTRY DO NOT STAND ASIDE');
  if (!(s.rows[0] && s.rows[0].open) || s.rows.filter((r) => r.open).length !== 1) wrong('"See the borders" IS NOT THE ONE TASK SHOWN OPEN');
  if (s.rows.filter((r) => r.aside && r.no.trim() === '–').length !== 2) wrong('THE TWO TASKS ARE NOT MARKED WITH A STROKE');
  if (!s.locked || s.marks < 1) wrong('FAST TIME IS NOT LOCKED WHILE A TASK CAN BE DONE');
  await ask(1); const refused = await ask(5);
  if (refused > 3) wrong(`A FAST SPEED WAS TAKEN WHILE LOCKED (speed ${refused})`);
  if (out) await page.screenshot({ path: `${out}/aside-1.png`, timeout: 120000 }).catch(() => {});

  // 2. the one task done: the lock is off, the chapter stays
  await page.evaluate(() => __genesis.update({ panel: 'map' })); await pause(3000);
  await page.evaluate(() => __genesis.update({ panel: 'none', notice: '' })); await pause(1200);
  s = await now();
  const taken = await ask(5);
  console.log(`2. the map opened: done ${s.done.join(', ') || 'nothing'}; ${list(s)}; the card says "${s.foot}"; fast time ${s.locked ? 'LOCKED' : 'open'} (${s.marks} locks on the speeds); a fast speed asked for: ${taken > 3 ? 'taken' : 'REFUSED'}; chapter ${s.chapter + 1}, card "${s.card}"`);
  if (!s.done.includes('nations-map')) wrong('THE TASK WAS NOT TICKED');
  if (s.locked || s.marks > 0 || taken <= 3) wrong('FAST TIME STAYED LOCKED BEHIND TASKS THAT CANNOT BE DONE');
  if (!/done/i.test(s.foot)) wrong('THE CARD DOES NOT SAY THE FIELDWORK IS DONE');
  if (s.chapter !== 7 || s.card === 'done') wrong('THE CHAPTER CLOSED WITHOUT ITS OBJECTIVE');
  if (out) await page.screenshot({ path: `${out}/aside-2.png`, timeout: 120000 }).catch(() => {});

  // 3. a world of nations: nothing stands aside, and the lock is back
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('experiment'); g.update({ panel: 'none', hintStep: 9 }); g.actions.skipTo(8); });
  const t0 = Date.now();
  for (;;) { await pause(8000); const st = await page.evaluate(() => { const x = __genesis.state.stats; return x ? x.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.update({ panel: 'none' }); });
  await pause(3000);
  await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); g.update({ campaignCard: '', quiz: null, crisis: null, stuck: null }); });
  await pause(2500);
  s = await now();
  console.log(`3. the world skipped on (${((Date.now() - t0) / 60000).toFixed(1)} min): ${s.towns} towns, ${s.nations} countries; chapter ${s.chapter + 1}: ${list(s)}; aside: ${s.aside.join(', ') || 'none'}; fast time ${s.locked ? 'locked' : 'OPEN'}`);
  if (s.nations < 1) wrong('THE WORLD HAS NO COUNTRY: the check cannot tell');
  if (s.chapter === 7) {
    if (s.aside.length) wrong('A TASK STILL STANDS ASIDE IN A WORLD THAT HAS WHAT IT ASKS FOR');
    if (!s.locked) wrong('FAST TIME IS NOT LOCKED AGAIN NOW THAT THE TASKS CAN BE DONE');
    if (!(s.rows[1] && s.rows[1].open && /02/.test(s.rows[1].no))) wrong('"Trace a war" IS NOT THE TASK SHOWN OPEN');
  } else wrong(`THE CHAPTER CLOSED WITH TASKS THAT COULD BE DONE (now chapter ${s.chapter + 1})`);
  if (out) await page.screenshot({ path: `${out}/aside-3.png`, timeout: 120000 }).catch(() => {});

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'A TASK THAT CANNOT BE DONE STANDS ASIDE, AND COMES BACK WITH ITS SUBJECT' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
