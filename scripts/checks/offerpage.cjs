// The field team's offer, "This chapter has stalled". It comes when a chapter's objective has not moved for three
// minutes, with a change at half price that brings the objective on. It also came three minutes into the fieldwork
// of every chapter whose objective the world had already met (a world ahead of its mission, which is every chapter
// taken up after the fast speeds are unlocked): the chapter was said to have stalled while it waited only for the
// player, and the offer was to hurry what had happened (decision 279). Here, in Game mode on a phone, in a world
// of animals and no towns:
//   1. the mission is at a chapter the world has already met, its fieldwork not done: four minutes of running time
//      bring no offer;
//   2. the mission is at "A city", which this world is far from: the offer comes within five minutes.
// Usage: node offerpage.cjs
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=128&esize=128&eiter=60';
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', Q, [390, 844]);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  const now = () => page.evaluate(() => { const s = __genesis.state, st = s.stats || {}, c = s.campaign; return { stage: st.stage, kinds: st.livingSpecies, towns: st.settlements || 0, year: st.simYear, chapter: c ? c.chapter : -1, progress: c ? c.progress : -1, done: c && c.tasksDone ? c.tasksDone.length : 0, locked: c ? !!c.locked : false, card: s.campaignCard, offer: s.stuck ? s.stuck.says : '', speed: s.speedIndex }; });
  // the mission taken up at a chapter, as a returning player finds it, and its briefing answered
  const takeUp = async (chapter) => {
    await page.evaluate((chapter) => { const seed = new URLSearchParams(location.search).get('seed'); const year = __genesis.state.stats.simYear; localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter, insight: 900, earned: 900, spent: 0, stars: Array(chapter).fill(2), minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: true, year, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); }, chapter);
    await h.go(Q);
    await pause(3000);
    await page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.update({ panel: 'none', uiHidden: false }); });
    await pause(3000);
    await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); });
    await pause(2500);
  };
  // time runs at the mission's own pace for so long; every card but the offer is answered as it comes, and the
  // offer is noted and declined
  const run = async (ms, untilOffer) => {
    const t0 = Date.now(); const seen = { offer: '', at: 0, cards: 0 };
    while (Date.now() - t0 < ms) {
      const r = await page.evaluate(() => {
        const g = __genesis, s = g.state, a = g.actions, c = s.campaign;
        if (s.stuck) { const says = s.stuck.says; a.campaignDismiss(); return { offer: says }; }
        if (s.campaignCard === 'brief') { a.campaignBegin(); return { card: 1 }; }
        if (s.quiz) { if (s.quiz.picked < 0) a.campaignAnswer(s.quiz.q.answer); else a.campaignDismiss(); return { card: 1 }; }
        if (s.crisis) { a.campaignChoose(s.crisis.options.length - 1); return { card: 1 }; }
        if (s.catastrophe || s.visit) { g.update({ catastrophe: null, visit: null }); g.setSpeed(3); return { card: 1 }; }
        if (s.speedIndex === 0) g.setSpeed(3);
        return {};
      });
      if (r.offer) { seen.offer = r.offer; seen.at = Date.now() - t0; if (untilOffer) break; }
      if (r.card) seen.cards++;
      await pause(1500);
    }
    return seen;
  };

  await pause(4000);
  await h.warp(40);
  await page.evaluate(() => __genesis.update({ uiHidden: false }));
  let s = await now();
  for (let k = 0; k < 120 && !(s.stage === 'animals' && s.kinds > 10); k++) { await pause(2000); s = await now(); }
  console.log(`a world of animals: year ${(s.year / 1e6).toFixed(1)} million, ${s.kinds} kinds, ${s.towns} towns`);
  if (s.stage !== 'animals') wrong('THE WORLD DID NOT REACH ITS ANIMALS');
  // (the world is kept, so that the page opened again finds it)
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await pause(8000);

  // 1. a chapter the world has met (the fourth, or the fifth where no animal lives on land yet)
  let met = -1;
  for (const chapter of [3, 4, 2]) { await takeUp(chapter); s = await now(); if (s.progress >= 1 && s.chapter === chapter) { met = chapter; break; } }
  if (met < 0) wrong(`NO CHAPTER FOUND THAT THIS WORLD HAS MET (the last tried: chapter ${s.chapter + 1}, progress ${s.progress})`);
  else {
    console.log(`1. the mission at chapter ${met + 1}: objective met (progress ${s.progress}), ${s.done} of its tasks done, fast time ${s.locked ? 'locked' : 'NOT LOCKED'}`);
    if (!s.locked) wrong('THE FIELDWORK IS NOT WAITING');
    const a = await run(250000, false);
    s = await now();
    console.log(`   after ${Math.round(250)} s of running time: ${a.offer ? `THE OFFER CAME at ${Math.round(a.at / 1000)} s: "${a.offer.slice(0, 80)}"` : 'no offer'}; ${a.cards} other cards answered; still chapter ${s.chapter + 1}, ${s.done} tasks done`);
    if (a.offer) wrong('A CHAPTER THE WORLD HAS MET WAS SAID TO HAVE STALLED');
    if (s.chapter !== met) wrong('THE CHAPTER CLOSED WITH ITS FIELDWORK UNDONE');
  }

  // 2. "A city" in a world without a town
  await page.evaluate(() => __genesis.setSpeed(0));
  await takeUp(6);
  s = await now();
  console.log(`2. the mission at chapter ${s.chapter + 1}: progress ${s.progress}, ${s.towns} towns`);
  if (s.chapter !== 6 || s.progress >= 1) wrong('THE MISSION IS NOT AT A CHAPTER THE WORLD HAS YET TO MEET');
  const b = await run(330000, true);
  console.log(`   ${b.offer ? `the offer came after ${Math.round(b.at / 1000)} s: "${b.offer.slice(0, 80)}"` : 'NO OFFER in 330 s'}; ${b.cards} other cards answered`);
  if (!b.offer) wrong('A CHAPTER THAT HAS STALLED BROUGHT NO OFFER');

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'THE FIELD TEAM OFFERS HELP ONLY WHERE THE WORLD IS BEHIND' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
