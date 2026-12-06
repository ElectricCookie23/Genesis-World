// The title screen, which every start opens on and which asks how to play (since December 2026), at four screen
// sizes and two more laptops: a phone, a small phone, a tablet upright and a laptop. At each: none of its names, figures or the three
// ways to play is cut off or runs off the side, the three ways to play are each wide enough to read (they stood
// three abreast on a phone, a hundred points each, their names cut to two letters), and the page does not scroll
// sideways; it opens at its top with the keyboard on a way to play. Prints how far the screen has to be scrolled to reach its foot, and saves a picture of each.
// Usage: node titlepage.cjs <out dir>      (SIZES=1280x720,1366x768 for some sizes only)
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  let bad = 0;
  for (const size of (process.env.SIZES || '390x844,360x640,768x1024,1280x720,1366x768,1280x650').split(',').map((x) => x.split('x').map(Number))) {
    const h = await open('webgl', '&title&noadapt&dsize=128&esize=128&eiter=60', size);
    await h.page.waitForFunction(() => !__genesis.state.opening, null, { timeout: 120000 }).catch(() => {});
    await h.page.waitForTimeout(5000);
    const m = await h.page.evaluate(() => { const W = innerWidth; const cut = []; for (const el of document.querySelectorAll('[class*="titleMode"] b, [class*="titleMode"] em, [class*="titleRead"] span, [class*="titleName"] span')) { const r = el.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1 || el.scrollWidth > el.clientWidth + 1) cut.push(`${(el.textContent || '').slice(0, 20)} ${Math.round(r.left)}..${Math.round(r.right)}`); } const modes = [...document.querySelectorAll('[class*="titleRow"] > button')].map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}@${Math.round(r.top)}`; }); const sp = document.querySelector('[class*="splash"]'); return { welcome: __genesis.state.welcome, top: sp ? Math.round(sp.scrollTop) : 0, focus: /titleMode/.test((document.activeElement || {}).className || ''), cut, modes, scrolls: sp ? sp.scrollHeight - sp.clientHeight : -1, sideways: sp ? sp.scrollWidth > sp.clientWidth + 1 : false }; });
    const narrow = m.modes.some((x) => Number(x.split('x')[0]) < 200);
    // (it opens at its top, with the keyboard on one of the three ways to play)
    if (m.top > 0) { bad++; console.log(`   OPENS SCROLLED ${m.top} DOWN`); }
    if (!m.focus) { bad++; console.log('   THE KEYBOARD IS NOT ON A WAY TO PLAY'); }
    // (a laptop's screen shows all of it: at 1280 by 720 its foot, "Begin" on each way to play, was 76 points under the edge)
    if (size[0] >= 1000 && size[1] >= 700 && m.scrolls > 1) { bad++; console.log(`   ON A LAPTOP IT HAS TO BE SCROLLED ${m.scrolls} POINTS TO REACH ITS FOOT`); }
    if (!m.welcome || m.cut.length || m.sideways || narrow || m.modes.length !== 3) bad++;
    console.log(size.join('x').padEnd(10), !m.welcome ? 'NO TITLE SCREEN' : m.cut.length ? `CUT OFF: ${m.cut.join(' | ')}` : narrow ? 'A WAY TO PLAY IS TOO NARROW TO READ' : m.sideways ? 'SCROLLS SIDEWAYS' : 'fits', `(ways to play ${m.modes.join(', ')}; ${m.scrolls > 0 ? `scrolls ${m.scrolls} to its foot` : 'all on one screen'})`);
    await h.page.screenshot({ path: `${out}/title-${size[0]}${size[0] === 1280 && size[1] !== 720 ? 'x' + size[1] : ''}.png`, timeout: 120000 }).catch(() => {});
    if (size[0] < 500) { await h.page.evaluate(() => { const sp = document.querySelector('[class*="splash"]'); sp.scrollTop = sp.scrollHeight; }); await h.page.waitForTimeout(1500); await h.page.screenshot({ path: `${out}/title-${size[0]}-foot.png`, timeout: 120000 }).catch(() => {}); }
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE TITLE SCREEN FITS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
