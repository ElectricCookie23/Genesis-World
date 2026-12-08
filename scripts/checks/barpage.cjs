// The clock and the tabs (the time bar, until December 2026) at screens between a phone and a laptop (a phone on its side, a tablet either way up, a narrow window,
// a small laptop): on a fresh world with the map open, for each size, how many rows the speeds make, whether
// any speed or tab is off the screen or lies on another, and whether the open panel lies on the speeds or the tabs. Layout does
// not depend on the graphics card, so this can be judged in a headless browser.
// Usage: node barpage.cjs <out dir>
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  let bad = 0;
  for (const size of (process.env.SIZES || '844x390,768x1024,900x700,1024x768,1200x800,1280x720').split(',').map((x) => x.split('x').map(Number))) {
    const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', size);
    await h.page.waitForTimeout(8000);
    await h.page.evaluate(() => { const g = __genesis; g.update({ hintStep: 9, panel: 'map' }); g.setSpeed(0); });
    await h.page.mouse.move(200, 200); await h.page.waitForTimeout(4500);
    // (since December 2026 the bar is two things: the clock, with the speeds and the line of time, along the bottom,
    // and the rail of tabs, down the right side or in two rows under the clock. The marks on the line of time lie on
    // one another on purpose and are left out of the count of buttons that overlap.)
    const m = await h.page.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
      const clock = box('[class*="clock"]'), rail = box('[class*="rail"]');
      const bs = [...document.querySelectorAll('[class*="speeds"] button, [class*="rail"] button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 2);
      const rows = [...new Set([...document.querySelectorAll('[class*="speeds"] button')].map((b) => Math.round(b.getBoundingClientRect().top)))].length;
      const head = [...document.querySelectorAll('h2')].filter((x) => x.getBoundingClientRect().height > 0).pop();
      let panel = null; for (let p = head; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.position === 'absolute') { panel = p.getBoundingClientRect(); break; } }
      let overlap = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (bs[i].left < bs[j].right - 1 && bs[i].right > bs[j].left + 1 && bs[i].top < bs[j].bottom - 1 && bs[i].bottom > bs[j].top + 1) overlap++;
      const meets = (p, q) => !!p && !!q && p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1;
      // (the clock is as wide as the screen and mostly empty: what the panel must keep clear of is its buttons)
      const speeds = box('[class*="speeds"]');
      const r4 = (r) => (r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null);
      return { found: !!clock && !!rail && bs.length >= 12, rows, speeds: r4(speeds), rail: r4(rail), panel: r4(panel), buttons: bs.length, off: bs.filter((b) => b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1).length, overlap, into: meets(panel, speeds) || meets(panel, rail) };
    });
    const into = m.into;
    if (!m.found || !m.panel || into || m.off || m.overlap || m.rows > 2) bad++;
    console.log(size.join('x').padEnd(10), JSON.stringify(m), !m.found ? 'NO CLOCK OR RAIL FOUND' : !m.panel ? 'NO PANEL OPEN' : into ? 'THE PANEL LIES ON THE SPEEDS OR THE TABS' : 'panel clear of the speeds and the tabs');
    await h.page.screenshot({ path: `${out}/bar-${size[0]}x${size[1]}.png`, timeout: 120000 }).catch(() => {});
    // The top row in each of the three ways to play (added 2026-12-05: at 768 wide it had no room for one figure of
    // the world, at 1200 for one only, and the name of the mode stood on two lines): at least three figures are to be seen (two under 1000 wide), the mode's name
    // is on one line, nothing in the row lies on anything else in it, and the words along the line of time do not
    // lie on one another. Where the line of time is shown it is at least 150 points long (in Game mode at 768 wide
    // it was 12).
    for (const mode of ['experiment', 'play', 'watch']) {
      await h.page.evaluate((md) => { const g = __genesis; g.actions.setMode(md); g.update({ panel: 'none', campaignCard: '' }); g.setSpeed(0); }, mode);
      await h.page.waitForTimeout(2500);
      const t = await h.page.evaluate(() => {
        const strip = document.querySelector('[class*="strip"]').getBoundingClientRect();
        const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.top < strip.bottom - 4 && r.right <= innerWidth + 1 ? r : null; };
        // (the figures stand in a row of their own that scrolls and fades at its right end: one is seen when it is
        // wholly inside that row and clear of the fade)
        const row = document.querySelector('[class*="stats"]').getBoundingClientRect();
        const figs = [...document.querySelectorAll('[class*="stats"] > span')].filter((el) => { const r = vis(el); return !!r && r.left >= row.left - 1 && r.right <= row.right - 20; }).length;
        const mb = document.querySelector('[class*="modeButton"]'), mr = mb ? mb.getBoundingClientRect() : null;
        const parts = [document.querySelector('[class*="when2"]'), mb, document.querySelector('[class*="helpRow"]'), document.querySelector('[class*="stats"]')].filter(Boolean).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 2);
        let on = 0; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (parts[i].left < parts[j].right - 1 && parts[i].right > parts[j].left + 1 && parts[i].top < parts[j].bottom - 1 && parts[i].bottom > parts[j].top + 1) on++;
        const words = [...document.querySelectorAll('[class*="tlMark"], [class*="tlBand"] > span')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 2);
        let wordsOn = 0; for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) if (words[i].left < words[j].right - 1 && words[i].right > words[j].left + 1 && words[i].top < words[j].bottom - 1 && words[i].bottom > words[j].top + 1) wordsOn++;
        const tl = document.querySelector('[class*="timeline"]');
        // (the tabs and the speeds again, in this way to play: Game mode has a tab more and locks on three speeds)
        const bs = [...document.querySelectorAll('[class*="speeds"] button, [class*="rail"] button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 2);
        const off = bs.filter((b) => b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1).length;
        let lie = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (bs[i].left < bs[j].right - 1 && bs[i].right > bs[j].left + 1 && bs[i].top < bs[j].bottom - 1 && bs[i].bottom > bs[j].top + 1) lie++;
        // (and what stands down the left side ends above the speeds)
        const col = document.querySelector('[class*="leftCol"]'), cr = col ? col.getBoundingClientRect() : null, sp = document.querySelector('[class*="speeds"]').getBoundingClientRect();
        const under = cr && cr.height > 2 && cr.bottom > sp.top + 1 && cr.left < sp.right && cr.right > sp.left ? Math.round(cr.bottom - sp.top) : 0;
        return { off, lie, under, figs, modeHigh: mr ? Math.round(mr.height) : 0, on, wordsOn, line: tl ? Math.round(tl.getBoundingClientRect().width) : 0 };
      });
      const faults = [t.off ? `${t.off} TABS OR SPEEDS OFF THE SCREEN` : '', t.lie ? `${t.lie} TABS OR SPEEDS LIE ON ONE ANOTHER` : '', t.under ? `THE LEFT SIDE RUNS ${t.under} POINTS DOWN OVER THE SPEEDS` : '', t.figs < (size[0] >= 1000 ? 3 : 2) ? `ONLY ${t.figs} FIGURES OF THE WORLD IN THE TOP ROW` : '', t.modeHigh > 44 ? `THE MODE'S NAME IS ON TWO LINES (${t.modeHigh} high)` : '', t.on ? `${t.on} PARTS OF THE TOP ROW LIE ON ONE ANOTHER` : '', t.wordsOn ? `${t.wordsOn} WORDS ALONG THE LINE OF TIME LIE ON ONE ANOTHER (the line is ${t.line} long)` : '', t.line > 0 && t.line < 150 ? `THE LINE OF TIME IS ONLY ${t.line} POINTS LONG` : ''].filter(Boolean);
      if (faults.length) { bad++; await h.page.screenshot({ path: `${out}/bar-${size[0]}x${size[1]}-${mode}.png`, timeout: 120000 }).catch(() => {}); }
      console.log(`   ${mode.padEnd(10)} ${t.figs} figures, the line of time ${t.line} long  ${faults.join('; ') || 'top row fits'}`);
    }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE BAR FITS AT EVERY SIZE' : 'NOT AS EXPECTED');
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
