// Where a great event's card comes in on a phone. The cards came in at the top left, where the mission's card is;
// each stays twenty seconds and a world of nations has a great event more often than that, so the task to do next
// lay under a card most of the time (seen in the pictures of the whole mission replayed on a phone, 2026-12-06).
// They now come in under whatever stands at the top left, short where the room is small, and not at all where
// there is none. Here, on a phone and a small phone, with the mission at chapter 8 in a world skipped on to its
// nations and lived at the pace of history for a minute and a half, looked at twice a second:
//   - how often a card of the feed is on the page, and how often it lies on the mission's card (never);
//   - that it ends above the clock, and its cross can be pressed (looked at each time, pressed once);
//   - the same in Experiment mode, with a sheet open and without.
// Usage: node feedplace.cjs <out dir>      (SIZES=390x844)
const { open } = require('./h.cjs');
const SIZES = (process.env.SIZES || '390x844,360x640').split(',').map((s) => s.split('x').map(Number));
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of SIZES) {
    const h = await open('webgl', Q + '&fresh', size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    await pause(5000);
    await page.evaluate((k) => { const seed = new URLSearchParams(location.search).get('seed'); localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter: k, insight: 900, earned: 900, spent: 0, stars: Array(k).fill(2), minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); location.reload(); }, 7).catch(() => {});
    await pause(4000);
    await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && !window.__genesis.state.opening, null, { timeout: 300000 });
    await page.evaluate(() => { const g = __genesis; g.scene.cam.autoOrbit = 0; g.actions.setSlowOnEvents(false); g.actions.setMode('experiment'); g.update({ panel: 'none', hintStep: 9 }); g.actions.skipTo(8); });
    const t0 = Date.now();
    for (;;) { await pause(8000); const st = await page.evaluate(() => { const x = __genesis.state.stats; return x ? x.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
    // (the cards of the mission itself are put away as they come: this check is of the feed)
    const clear = () => page.evaluate(() => { const g = __genesis, s = g.state; if (s.campaignCard === 'brief') g.actions.campaignBegin(); if (s.visit) g.actions.answerVisit(''); if (s.campaignCard || s.quiz || s.crisis || s.stuck || s.catastrophe) g.update({ campaignCard: '', quiz: null, crisis: null, stuck: null, catastrophe: null }); if (s.speedIndex !== 3) g.setSpeed(3); });
    const look = () => page.evaluate(() => {
      const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
      const card = box(document.querySelector('[class*="feedCard"]')), hud = box(document.querySelector('[class*="campHud"]')) || box(document.querySelector('[class*="leftCol"] > *')), clock = box(document.querySelector('[class*="clock"]')), sheet = box(document.querySelector('[class*="side"]'));
      if (!card) return { card: false };
      const over = (a, b) => !!a && !!b && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      const cross = document.querySelector('[class*="feedCard"] button[aria-label="Dismiss"]'), cr = cross ? cross.getBoundingClientRect() : null;
      const top = cr ? document.elementFromPoint((cr.left + cr.right) / 2, (cr.top + cr.bottom) / 2) : null;
      return { card: true, onHud: over(card, hud), underClock: !!clock && card.bottom > clock.top + 1, underSheet: over(card, sheet), crossOk: !!cross && !!top && (top === cross || cross.contains(top)), x: cr ? (cr.left + cr.right) / 2 : 0, y: cr ? (cr.top + cr.bottom) / 2 : 0, h: Math.round(card.height), top: Math.round(card.top), bottom: Math.round(card.bottom), seen: Number(getComputedStyle(document.querySelector('[class*="feedCard"]')).opacity), key: __genesis.state.feed[0] ? __genesis.state.feed[0].key : '', short: !!document.querySelector('[class*="feedShort"]') };
    });
    const watch = async (name, secs) => {
      const n = { looks: 0, card: 0, onHud: 0, underClock: 0, underSheet: 0, noCross: 0, short: 0, faint: 0 }; let shot = false, pressed = '', at = '';
      const t = Date.now();
      while (Date.now() - t < secs * 1000) {
        await clear(); await pause(450);
        const l = await look(); n.looks++;
        if (!l.card) continue;
        n.card++; if (l.onHud) n.onHud++; if (l.underClock) n.underClock++; if (l.underSheet) n.underSheet++; if (!l.crossOk) n.noCross++; if (l.short) n.short++; if (l.seen < 0.9) n.faint++;
        if (!at) at = `${l.top} to ${l.bottom}`;
        // (the picture with time held for it: a picture takes seconds here, and a card stays twenty)
        if (out && !shot && n.card > 3) { shot = true; await page.evaluate(() => __genesis.setSpeed(0)); await pause(700); await page.screenshot({ path: `${out}/feed-${size[0]}-${name}.png`, timeout: 120000 }).catch(() => {}); }
        // (the feed holds up to four and shows the newest: the one pressed away must be gone, whatever comes after it)
        // (and a card at rest: one still coming in moves on under the finger, and the press lands beside the cross)
        if (!pressed && l.crossOk && n.card > 5 && l.seen > 0.99) { await page.mouse.click(l.x, l.y); await pause(400); pressed = (await page.evaluate((key) => __genesis.state.feed.some((f) => f.key === key), l.key)) ? 'ITS CROSS DID NOTHING' : 'put away by its cross'; }
      }
      console.log(`${size.join('x')} ${name}: a card of the feed at ${n.card} of ${n.looks} looks (${n.short} short${at ? ', from ' + at : ''}); on the card at the top left ${n.onHud}, under the clock ${n.underClock}, under a sheet ${n.underSheet}, cross out of reach ${n.noCross}, still coming in ${n.faint}${pressed ? '; ' + pressed : ''}`);
      // (a look or two while something else is opening or closing is the page between two states, not a fault)
      if (n.onHud > 2) wrong('A CARD OF THE FEED LAY ON THE CARD AT THE TOP LEFT');
      if (n.underClock + n.underSheet > 2) wrong('A CARD OF THE FEED RAN UNDER THE CLOCK OR A SHEET');
      if (n.noCross > 2) wrong('A CARD OF THE FEED COULD NOT BE PUT AWAY');
      if (n.card > 6 && n.faint > n.card / 2) wrong('THE CARD OF THE FEED IS MOSTLY NOT TO BE SEEN (it keeps coming in anew)');
      if (/NOTHING/.test(pressed)) wrong('THE CROSS DID NOTHING');
      return n;
    };
    await page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.update({ panel: 'none' }); });
    await pause(3000); await clear(); await pause(1500);
    const hud = await page.evaluate(() => { const el = document.querySelector('[class*="campHud"]'); const r = el ? el.getBoundingClientRect() : null; return r ? `${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight}` : 'NOT THERE'; });
    console.log(`${size.join('x')}: the mission's card stands from ${hud}`);
    const a = await watch('mission', 90);
    await page.evaluate(() => { const g = __genesis; g.actions.setMode('experiment'); g.update({ panel: 'none' }); });
    await pause(1500);
    const b = await watch('experiment', 45);
    if (size[1] >= 800 && b.card === 0) wrong('NO CARD OF THE FEED CAME IN EXPERIMENT MODE: the check cannot tell');
    await page.evaluate(() => __genesis.update({ panel: 'graphs' })); await pause(1500);
    await watch('experiment-sheet', 30);
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'A GREAT EVENT\'S CARD COMES IN BESIDE WHAT IS ON THE PHONE\'S SCREEN, NOT ON IT' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
