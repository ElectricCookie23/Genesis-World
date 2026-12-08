// "Fork the timeline here", on a computer: a second future runs beside this one, the two are compared on a card,
// and the visitor can cross over to the other or end it. Here, in a world of animals:
//   1. the timeline is forked: the card "Two futures" comes, with both futures at the year of the fork; where it
//      stands, whether anything lies on it or it on anything of the left column, and whether its two buttons can
//      be pressed where they stand;
//   2. time runs for a while: both futures move on, at the same pace, and they are no longer the same world;
//   3. "cross over to it" is pressed with a real press: the world on screen is now the one that was the other
//      (its kinds of animal, its count of animals), and the other is the one that was on screen;
//   4. time runs on: both still move;
//   5. "end the other future" is pressed: the card goes, and this world runs on alone.
// Usage: node forkpage.cjs <out dir> [sizes, default 1280x720,1024x768]
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=128&esize=128&eiter=60';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of (process.argv[3] || '1280x720,1024x768').split(',').map((x) => x.split('x').map(Number))) {
    const tag = size.join('x');
    const h = await open('webgl', Q, size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    const both = () => page.evaluate(() => { const s = __genesis.state, a = s.stats, b = s.other ? s.other.stats : null; const f = (w) => (w ? { year: w.simYear, kinds: w.livingSpecies, animals: Math.round(w.population), temp: Math.round(w.meanTemp * 100) / 100 } : null); return { here: f(a), other: f(b), has: !!s.other, forkedAt: s.other ? s.other.forkedAt : -1, notice: s.notice || '', told: s.other ? s.other.events.length : 0 }; });
    const card = () => page.evaluate(() => {
      const el = [...document.querySelectorAll('[class*="_panel_"]')].find((p) => /Two futures/.test(p.textContent || '') && p.getBoundingClientRect().width < 400);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const buttons = [...el.querySelectorAll('button')].map((b) => { const q = b.getBoundingClientRect(), x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2, top = document.elementFromPoint(x, y); return { says: (b.textContent || '').trim(), x, y, onTop: !!top && (top === b || b.contains(top)), under: top ? (top.className || top.tagName).toString().slice(0, 40) : '' }; });
      // what else of the interface shares its ground: every panel-like thing that crosses it by more than a few points
      const across = [...document.querySelectorAll('[class*="_panel_"], [class*="_leftCol_"] > *, [class*="_goalCard_"], [class*="_nowCard_"], [class*="_campHud_"]')].filter((x) => x !== el && !el.contains(x) && !x.contains(el)).map((x) => ({ x, q: x.getBoundingClientRect() })).filter(({ q }) => q.width > 10 && q.height > 10 && Math.min(q.right, r.right) - Math.max(q.left, r.left) > 6 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 6).map(({ x, q }) => `${(x.className || '').toString().split(' ')[0].replace(/^_|_[a-z0-9]+_\d+$/g, '')} "${(x.textContent || '').trim().slice(0, 24)}" (${Math.round(q.left)},${Math.round(q.top)} to ${Math.round(q.right)},${Math.round(q.bottom)})`);
      return { at: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, says: (el.textContent || '').replace(/\s+/g, ' ').slice(0, 160), buttons, across: [...new Set(across)] };
    });
    const run = async (ms) => { await page.evaluate(() => { const g = __genesis; if (g.state.catastrophe) g.update({ catastrophe: null }); g.setSpeed(4); }); await pause(ms); await page.evaluate(() => __genesis.setSpeed(0)); await pause(4000); };

    await pause(4000);
    await h.warp(40);
    await page.evaluate(() => { const g = __genesis; g.update({ uiHidden: false, panel: 'none' }); g.setSpeed(0); });
    await pause(3000);

    // 1. the fork
    await page.evaluate(() => __genesis.actions.fork());
    for (let k = 0; k < 60; k++) { await pause(2000); const b = await both(); if (b.other && b.other.year >= b.here.year) break; }
    let b = await both(), c = await card();
    console.log(`${tag} 1. forked at year ${Math.round(b.forkedAt).toLocaleString('en')}: this one at ${b.here ? Math.round(b.here.year).toLocaleString('en') : '?'} with ${b.here ? b.here.kinds : '?'} kinds, the other at ${b.other ? Math.round(b.other.year).toLocaleString('en') : 'NOTHING'} with ${b.other ? b.other.kinds : '?'}`);
    if (!b.has || !b.other) { wrong(`${tag}: NO SECOND FUTURE`); await h.browser.close(); continue; }
    if (b.other.year !== b.here.year) wrong(`${tag}: THE TWO FUTURES DO NOT BEGIN AT ONE YEAR`);
    if (!c) wrong(`${tag}: NO CARD OF THE TWO FUTURES`);
    else {
      console.log(`${tag}    the card stands at ${c.at.join(', ')}${c.inside ? '' : ' (NOT WHOLLY ON THE SCREEN)'}; buttons: ${c.buttons.map((x) => `"${x.says}" ${x.onTop ? 'can be pressed' : 'UNDER ' + x.under}`).join(', ')}; sharing its ground: ${c.across.length ? c.across.join('; ') : 'nothing'}`);
      if (!c.inside) wrong(`${tag}: THE CARD IS NOT WHOLLY ON THE SCREEN`);
      if (c.across.length) wrong(`${tag}: THE CARD OF THE TWO FUTURES AND ANOTHER CARD LIE ON EACH OTHER`);
      if (c.buttons.some((x) => !x.onTop)) wrong(`${tag}: A BUTTON OF THE CARD CANNOT BE PRESSED`);
    }
    if (out) await page.screenshot({ path: `${out}/fork-${tag}.png`, timeout: 120000 }).catch(() => {});

    // 2. both run
    const b0 = b;
    await run(20000);
    b = await both();
    console.log(`${tag} 2. after 20 s of time: this one at ${Math.round(b.here.year).toLocaleString('en')} (${b.here.kinds} kinds, ${b.here.animals.toLocaleString('en')} animals), the other at ${Math.round(b.other.year).toLocaleString('en')} (${b.other.kinds} kinds, ${b.other.animals.toLocaleString('en')} animals); ${b.told} things told of the other`);
    if (b.here.year <= b0.here.year || b.other.year <= b0.other.year) wrong(`${tag}: A FUTURE DID NOT MOVE`);
    if (Math.abs(b.here.year - b.other.year) > Math.max(30000, (b.here.year - b0.here.year) * 0.25)) wrong(`${tag}: THE TWO FUTURES ARE NOT AT ONE PACE`);
    const same = b.here.kinds === b.other.kinds && b.here.animals === b.other.animals && b.here.temp === b.other.temp;
    if (same) console.log(`${tag}    (the two are still the same world by these numbers)`);

    // 3. crossing over
    c = await card();
    const cross = c && c.buttons.find((x) => /cross over/.test(x.says));
    if (!cross || !cross.onTop) wrong(`${tag}: "cross over to it" CANNOT BE PRESSED`);
    else {
      const before = b;
      await page.mouse.click(cross.x, cross.y);
      let after = null, note = '';
      for (let k = 0; k < 40; k++) { await pause(1500); after = await both(); if (after.notice) note = after.notice; if (after.other && after.here && Math.abs(after.here.year - before.other.year) < 1 && after.here.kinds === before.other.kinds) break; }
      await pause(3000);
      after = await both();
      console.log(`${tag} 3. "cross over to it" pressed: the notice "${note.slice(0, 50)}"; this one now ${after.here.kinds} kinds, ${after.here.animals.toLocaleString('en')} animals at ${Math.round(after.here.year).toLocaleString('en')} (the other had ${before.other.kinds}, ${before.other.animals.toLocaleString('en')} at ${Math.round(before.other.year).toLocaleString('en')}); the other now ${after.other ? `${after.other.kinds} kinds, ${after.other.animals.toLocaleString('en')} animals at ${Math.round(after.other.year).toLocaleString('en')}` : 'NOTHING'} (this one had ${before.here.kinds}, ${before.here.animals.toLocaleString('en')} at ${Math.round(before.here.year).toLocaleString('en')})`);
      if (!note) wrong(`${tag}: NO NOTICE OF THE CROSSING`);
      if (after.here.kinds !== before.other.kinds || Math.abs(after.here.year - before.other.year) > 1) wrong(`${tag}: THE WORLD ON SCREEN IS NOT THE ONE THAT WAS THE OTHER`);
      if (!after.other || after.other.kinds !== before.here.kinds || Math.abs(after.other.year - before.here.year) > 1) wrong(`${tag}: THE OTHER IS NOT THE ONE THAT WAS ON SCREEN`);
      // 4. both still run
      await run(12000);
      const later = await both();
      console.log(`${tag} 4. after 12 s more: this one at ${Math.round(later.here.year).toLocaleString('en')}, the other at ${later.other ? Math.round(later.other.year).toLocaleString('en') : 'NOTHING'}`);
      if (later.here.year <= after.here.year || !later.other || later.other.year <= after.other.year) wrong(`${tag}: A FUTURE STOPPED AFTER THE CROSSING`);
    }

    // 5. the end of the other
    c = await card();
    const end = c && c.buttons.find((x) => /end the other/.test(x.says));
    if (!end || !end.onTop) wrong(`${tag}: "end the other future" CANNOT BE PRESSED`);
    else {
      await page.mouse.click(end.x, end.y);
      await pause(2000);
      const gone = await both(), still = await card();
      const y = gone.here.year;
      await run(8000);
      const on = await both();
      console.log(`${tag} 5. "end the other future" pressed: ${gone.has ? 'THE OTHER IS STILL THERE' : 'the other is gone'}, the card ${still ? 'STILL SHOWS' : 'is gone'}; this world ran on from ${Math.round(y).toLocaleString('en')} to ${Math.round(on.here.year).toLocaleString('en')}`);
      if (gone.has || still) wrong(`${tag}: THE OTHER FUTURE DID NOT END`);
      if (on.here.year <= y) wrong(`${tag}: THIS WORLD STOPPED`);
    }

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'A SECOND FUTURE RUNS BESIDE THIS ONE, CAN BE CROSSED TO, AND CAN BE ENDED' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
