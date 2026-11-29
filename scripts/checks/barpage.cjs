// The time bar at screens between a phone and a laptop (a phone on its side, a tablet either way up, a narrow window,
// a small laptop): on a fresh world with the map open, for each size, how many rows the bar's buttons make, whether
// any button is off the screen or lies on another, and whether the open panel reaches down into the bar. Layout does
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
    const m = await h.page.evaluate(() => {
      const bs = [...document.querySelectorAll('[class*="bar"] button')].map((b) => b.getBoundingClientRect());
      const rows = [...new Set(bs.map((b) => Math.round(b.top)))].length;
      const bar = document.querySelector('[class*="bar"]').getBoundingClientRect();
      const head = [...document.querySelectorAll('h2')].filter((x) => x.getBoundingClientRect().height > 0).pop();
      let panel = null; for (let p = head; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.position === 'absolute') { panel = p.getBoundingClientRect(); break; } }
      let overlap = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (bs[i].left < bs[j].right - 1 && bs[i].right > bs[j].left + 1 && bs[i].top < bs[j].bottom - 1 && bs[i].bottom > bs[j].top + 1) overlap++;
      return { rows, bar: [Math.round(bar.left), Math.round(bar.top), Math.round(bar.right), Math.round(bar.bottom)], panel: panel ? [Math.round(panel.left), Math.round(panel.top), Math.round(panel.right), Math.round(panel.bottom)] : null, off: bs.filter((b) => b.right > innerWidth || b.left < 0).length, overlap };
    });
    const into = !!m.panel && m.panel[3] > m.bar[1];
    if (into || m.off || m.overlap || m.rows > 2) bad++;
    console.log(size.join('x'), JSON.stringify(m), into ? 'THE PANEL REACHES INTO THE BAR' : 'panel clear of the bar');
    await h.page.screenshot({ path: `${out}/bar-${size[0]}x${size[1]}.png`, timeout: 120000 }).catch(() => {});
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE BAR FITS AT EVERY SIZE' : 'NOT AS EXPECTED');
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
