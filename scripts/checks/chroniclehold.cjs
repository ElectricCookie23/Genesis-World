// The chronicle holds still while it is read (decision 274). In a world of nations several things are told every
// second, and each came in at the head of the list at once: the row a finger was going to was another row when the
// finger came down, and the mission's "find a war in the chronicle" traced something else (found by the whole play
// of the mission, 2026-12-06). Here, on a phone with a touch screen and on a laptop with a mouse, in a world skipped
// on to its nations, with time running at the pace of history:
//   1. left alone, the list still takes new entries, in steps and not several times a second;
//   2. after a real drag of a finger down the list (a wheel's turn on the laptop) it does not change at all, for
//      as long as it is read further down, while the record behind it grows;
//   3. a war is looked for in the list and pressed with a real press, five times: each press traces a war;
//   4. back at the head of the list and left alone, the newest entries come in again.
// Usage: node chroniclehold.cjs      (TOUCH=1 for the phone to have a touch screen; ERA=8)
const { open } = require('./h.cjs');
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of [[390, 844], [1280, 720]]) {
    const phone = size[0] < 720, touch = phone && !!process.env.TOUCH;
    const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    await pause(6000);
    await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, Number(process.env.ERA || 8));
    const t0 = Date.now();
    for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
    await page.evaluate(() => { const g = __genesis; g.actions.setMode('experiment'); g.update({ panel: 'chronicle' }); g.setSpeed(3); });
    await pause(4000);
    const cdp = touch ? await page.context().newCDPSession(page) : null;
    // (a finger laid on the list, drawn up it and lifted: the list scrolls by that much, as under a real finger)
    const drag = async (x, y, dy) => {
      if (!cdp) { await page.mouse.move(x, y); await page.mouse.wheel(0, dy); return; }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let k = 1; k <= 6; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - (dy * k) / 6 }] }); await pause(30); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const tap = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    const look = () => page.evaluate(() => { const rows = [...document.querySelectorAll('[class*="logRow"]')]; const el = rows[0] ? rows[0].parentElement : null; const r = el ? el.getBoundingClientRect() : null; const s = __genesis.state; return { first: rows[0] ? rows[0].getAttribute('data-id') : '', n: rows.length, entries: s.chronicle.length, year: s.stats.simYear, top: el ? Math.round(el.scrollTop) : -1, x: r ? (r.left + r.right) / 2 : 0, y: r ? r.top + Math.min(260, r.height / 2) : 0, nations: s.realms.filter((x) => x.ended < 0).length }; });
    // (a ship from another world asks its question at this pace, and holds time until it is answered: answered at
    // once here, and time set running again; this check is of the list)
    let ships = 0;
    const clear = async () => { ships += await page.evaluate(() => { const g = __genesis; let n = 0; if (g.state.visit) { g.actions.answerVisit(''); n = 1; } if (g.state.speedIndex !== 3) g.setSpeed(3); return n; }); };
    const watch = async (secs) => { await clear(); let a = await look(); const from = a, t = Date.now(); let changes = 0; while (Date.now() - t < secs * 1000) { await pause(400); await clear(); const b = await look(); if (b.first !== a.first) changes++; a = b; } return { changes, grew: a.entries - from.entries, years: Math.round(a.year - from.year), secs: (Date.now() - t) / 1000, last: a }; };

    // 1. left alone
    const w0 = await look();
    console.log(`${size.join('x')}${touch ? ' (touch)' : ''}: a world of ${w0.nations} nations, ${w0.entries.toLocaleString('en')} entries in its record, ${w0.n} rows listed`);
    const alone = await watch(15);
    console.log(`   1. left alone for ${alone.secs.toFixed(0)} s: the record grew by ${alone.grew} entries, the list's first row changed ${alone.changes} times`);
    if (alone.grew < 5) wrong('NOTHING HAPPENS IN THIS WORLD: the check cannot tell');
    if (alone.changes < 1) wrong('THE LIST TOOK NO NEW ENTRY WHILE LEFT ALONE');
    if (alone.changes > alone.secs / 2.5 + 1.5) wrong('THE LIST STILL MOVES MORE OFTEN THAN EVERY TWO AND A HALF SECONDS');

    // 2. read: held
    await clear(); await pause(300);
    await drag(alone.last.x, alone.last.y, 60);
    await pause(800);
    const held = await watch(12);
    console.log(`   2. after ${touch ? 'a finger drawn up the list' : 'a turn of the wheel on the list'} (scrolled to ${held.last.top}): in ${held.secs.toFixed(0)} s the record grew by ${held.grew} entries, the list's first row changed ${held.changes} times`);
    if (held.last.top < 9) wrong('THE LIST DID NOT SCROLL UNDER THE ' + (touch ? 'FINGER' : 'WHEEL'));
    if (held.grew < 3) wrong('NOTHING HAPPENED MEANWHILE: the check cannot tell');
    if (held.changes > 0) wrong('THE LIST MOVED WHILE IT WAS BEING READ');

    // 3. a war found and pressed, five times
    let wars = 0; const got = [];
    for (let k = 0, again = 0; k < 5; k++) {
      await clear();
      // (a person looking for a war has a finger on the list, or the pointer: the list is touched first, as in 2)
      const l = await look(); await drag(l.x, l.y, 24); await pause(300);
      const at = await page.evaluate(async (k) => {
        const rows = [...document.querySelectorAll('[class*="logRow"]')].filter((x) => /war/.test(x.getAttribute('data-kind') || ''));
        const el = rows[Math.min(k, rows.length - 1)]; if (!el) return null;
        el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500));
        const b = el.getBoundingClientRect(); return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, kind: el.getAttribute('data-kind') };
      }, k);
      if (!at) { got.push('no war listed'); continue; }
      // (the time a person takes between seeing the row and pressing it)
      if (!touch) await page.mouse.move(at.x, at.y);
      await pause(900);
      const under = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); const row = el ? el.closest('[data-kind]') : null; return row ? row.getAttribute('data-kind') : el ? `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0].replace(/^_/, '').split('_')[0]} "${(el.textContent || '').trim().slice(0, 30)}"` : 'nothing'; }, at);
      await tap(at.x, at.y); await pause(900);
      const traced = await page.evaluate(() => { const s = __genesis.state; const e = s.whyEvent >= 0 ? s.events[s.whyEvent] : null; return e ? e.type : s.visit ? 'a ship' : ''; });
      // (a ship's question came up between the look and the press, and the press fell on its card: once more)
      if (traced === 'a ship' && again < 4) { again++; k--; continue; }
      got.push(traced || `nothing (under the press: ${under})`); if (/war/.test(traced)) wars++;
      await page.evaluate(() => __genesis.update({ whyEvent: -1, panel: 'chronicle' })); await pause(500);
    }
    console.log(`   3. a war pressed five times; traced: ${got.join(', ')}${ships ? ` (${ships} ships' questions were answered on the way)` : ''}`);
    if (wars < 5) wrong('A PRESS ON A WAR TRACED SOMETHING ELSE');

    // 4. back at the head and left alone (time is held meanwhile, so that "the newest" stays the same entry)
    await page.evaluate(() => { const g = __genesis; if (g.state.visit) g.actions.answerVisit(''); g.setSpeed(0); const el = document.querySelector('[class*="logRow"]'); if (el && el.parentElement) el.parentElement.scrollTop = 0; });
    if (!touch) await page.mouse.move(size[0] / 3, 300);
    await pause(phone ? 9500 : 18500);
    const after = await page.evaluate(() => { const s = __genesis.state; const row = document.querySelector('[class*="logRow"]'); const shown = s.chronicle.filter((id) => s.events[id]); return { first: row ? row.getAttribute('data-id') : '', newest: String(shown[shown.length - 1]), behind: row ? shown.length - 1 - shown.indexOf(Number(row.getAttribute('data-id'))) : -1 }; });
    console.log(`   4. back at the head of the list and left alone: ${after.first === after.newest ? 'the newest entry is at its head' : `THE LIST IS ${after.behind} ENTRIES BEHIND`}`);
    if (after.first !== after.newest) wrong('THE LIST DID NOT TAKE THE NEW ENTRIES AFTER IT WAS READ');

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE CHRONICLE HOLDS STILL WHILE IT IS READ' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
