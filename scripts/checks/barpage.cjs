// The clock and the tabs (the time bar, until December 2026) at screens between a phone and a laptop (a phone on its side, a tablet either way up, a narrow window,
// a small laptop): on a fresh world with the map open, for each size, how many rows the speeds make, whether
// any speed or tab is off the screen or lies on another, and whether the open panel lies on the speeds or the tabs. Layout does
// not depend on the graphics card, so this can be judged in a headless browser.
// Usage: node barpage.cjs <out dir>
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  let bad = 0;
  for (const size of [[844, 390], [768, 1024], [1024, 768], [1200, 800], [1280, 720]]) {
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
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE BAR FITS AT EVERY SIZE' : 'NOT AS EXPECTED');
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
