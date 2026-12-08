// The row of speeds in each of the three ways to play, with and without the "stop skip" button, at a small phone, a
// phone, a phone on its side and a laptop. In Game mode three of the speeds carry a lock and the row is wider; during
// a skip there is an eighth button. On a phone the row ran off the right side in Game mode and the last speed was cut
// in half (found by the tour check, 2026-12-05); the bar check looks at Experiment mode only. At each: every button is
// wholly on the screen, none lies on another, none has its name cut, and on a touch screen's sizes each is at least
// 28 points wide and 40 high.
// Usage: node speedspage.cjs <out dir>
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  let bad = 0;
  for (const size of [[360, 640], [390, 844], [844, 390], [1280, 720]]) {
    const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', size);
    await h.page.waitForTimeout(6000);
    for (const mode of ['experiment', 'play', 'watch']) {
      await h.page.evaluate((m) => { const g = __genesis; g.actions.setMode(m); g.update({ panel: 'none', campaignCard: '' }); }, mode);
      for (const skipping of [false, true]) {
        if (skipping) await h.page.evaluate(() => __genesis.actions.skipTo(5));
        await h.page.waitForTimeout(skipping ? 4000 : 2000);
        const m = await h.page.evaluate(() => {
          const bs = [...document.querySelectorAll('[class*="speeds"] button')];
          const rs = bs.map((b) => b.getBoundingClientRect());
          const name = (b) => (b.textContent || '').trim() || b.getAttribute('aria-label') || '?';
          const off = bs.filter((b, i) => rs[i].right > innerWidth + 0.5 || rs[i].left < -0.5 || rs[i].bottom > innerHeight + 0.5).map(name);
          const cut = bs.filter((b) => b.scrollWidth > b.clientWidth + 1).map(name);
          const over = []; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (rs[i].left < rs[j].right - 1 && rs[i].right > rs[j].left + 1 && rs[i].top < rs[j].bottom - 1 && rs[i].bottom > rs[j].top + 1) over.push(`${name(bs[i])}/${name(bs[j])}`);
          const small = innerWidth <= 720 ? bs.filter((b, i) => rs[i].width < 28 || rs[i].height < 40).map((b) => `${name(b)} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`) : [];
          return { n: bs.length, locks: document.querySelectorAll('[class*="speeds"] [class*="lockMark"]').length, stop: bs.some((b) => /stop skip/i.test(b.textContent || '')), right: Math.round(Math.max(...rs.map((r) => r.right))), W: innerWidth, off, cut, over, small, widths: rs.map((r) => Math.round(r.width)).join(' ') };
        });
        const faults = [m.off.length ? `OFF THE SCREEN: ${m.off.join(', ')}` : '', m.cut.length ? `NAME CUT: ${m.cut.join(', ')}` : '', m.over.length ? `ON ONE ANOTHER: ${m.over.join(', ')}` : '', m.small.length ? `TOO SMALL FOR A FINGER: ${m.small.join(', ')}` : '', skipping && !m.stop ? 'NO "STOP SKIP" BUTTON WHILE SKIPPING' : '', m.n < 7 ? `ONLY ${m.n} BUTTONS` : ''].filter(Boolean);
        if (faults.length) bad++;
        console.log(`${size.join('x').padEnd(9)} ${mode.padEnd(10)} ${skipping ? 'skipping' : '        '} ${m.n} buttons, ${m.locks} locked, to ${m.right} of ${m.W} (widths ${m.widths})  ${faults.join('; ') || 'fits'}`);
        if (out && (faults.length || (mode === 'play' && skipping))) await h.page.screenshot({ path: `${out}/speeds-${size[0]}-${mode}${skipping ? '-skip' : ''}.png`, timeout: 120000 }).catch(() => {});
        if (skipping) { await h.page.evaluate(() => __genesis.actions.skipTo(-1)); await h.page.waitForTimeout(1500); }
      }
    }
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE SPEEDS FIT IN EVERY WAY TO PLAY' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
