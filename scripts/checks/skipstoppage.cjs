// A skip that stops by itself, seen in the page (in ten measured worlds every skip to the last age arrives, within
// nine thousand years of history, so this ending has to be brought about). A skip to the last age is started; as
// soon as there is a country, rocks are dropped on the world until the people are gone. The skip should then stop
// short, the page should say why in a notice, the "stop skip" button should go away, and nothing should be written
// to the console. Prints the notice.
// Usage: node skipstoppage.cjs <out dir>
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', [1280, 720]);
  await h.page.waitForTimeout(9000);
  // every notice the page puts up, and when (ms): a poll every four seconds once missed a notice that was wiped early
  await h.page.evaluate(() => { window.__notices = []; let was = ''; setInterval(() => { const n = __genesis.state.notice || ''; if (n !== was) { was = n; window.__notices.push([Math.round(performance.now()), n]); } }, 100); });
  const last = await h.page.evaluate(() => { const g = __genesis; g.update({ hintStep: 9 }); const sel = [...document.querySelectorAll('select option')].map((o) => Number(o.value)).filter((v) => Number.isFinite(v)); const to = Math.max(9, ...sel); g.actions.skipTo(to); return to; });
  const look = () => h.page.evaluate(() => { const s = __genesis.state; return { said: (window.__notices.find((n) => /^The skip has stopped/.test(n[1])) || [0, ''])[1], year: s.stats ? s.stats.simYear : 0, towns: s.stats ? s.stats.settlements ?? 0 : 0, history: !!(s.stats && s.stats.history), top: s.stats ? s.stats.topEra ?? -1 : -1, skip: s.stats ? s.stats.skipTo ?? null : null, notice: s.notice || '', stop: [...document.querySelectorAll('button')].some((b) => /stop skip/.test(b.textContent || '')) }; });
  const t0 = Date.now();
  let dropped = 0, seen = null, during = null, lastDrop = 0, sawStop = false;
  for (;;) {
    await h.page.waitForTimeout(4000);
    const s = await look();
    if (s.skip !== null) { during = during || s; if (s.stop) sawStop = true; }
    // (reaching a goal puts up a notice too)
    if (/^The skip has stopped/.test(s.notice) || s.said) { seen = { ...s, notice: s.said || s.notice }; break; }
    // two dozen rocks, spread over the world, and two dozen more every minute that there is still a country. Not
    // before there is one: towns come long before countries, and a skip rightly waits for ever while there has
    // never been a people to give up on.
    if (s.history && dropped < 600 && Date.now() - lastDrop > 60000) {
      lastDrop = Date.now();
      dropped += await h.page.evaluate((k) => { const g = __genesis; for (let i = 0; i < 24; i++) g.send({ type: 'tool', tool: 'meteor', cell: (k + i) * 397, power: 1 }); return 24; }, dropped);
    }
    if (s.top >= last && s.skip === null && dropped > 0) { console.log('the people reached the last age all the same:', JSON.stringify(s)); break; }
    if (Date.now() - t0 > 40 * 60000) { console.log('gave up waiting:', JSON.stringify(s)); break; }
  }
  if (seen) {
    await h.page.mouse.move(200, 300);
    await h.page.waitForTimeout(1500);
    await h.page.screenshot({ path: `${out}/skip-stopped.png`, timeout: 120000 }).catch((e) => console.log('shot failed', String(e).slice(0, 60)));
    await h.page.waitForTimeout(12000);
    const after = await look();
    // how long the notice stayed: from when it went up to the next change of the notice line
    const stayed = await h.page.evaluate(() => { const n = window.__notices, i = n.findIndex((x) => /^The skip has stopped/.test(x[1])); return i < 0 ? 0 : ((n[i + 1] ? n[i + 1][0] : performance.now()) - n[i][0]) / 1000; });
    console.log('the notice stayed up', stayed.toFixed(1), 's (it is given 9)');
    console.log('rocks dropped:', dropped, '| while skipping, a "stop skip" button was seen:', during ? sawStop : 'not seen skipping');
    console.log('notice:', seen.notice);
    console.log('afterwards: skipping', after.skip !== null, '| "stop skip" button', after.stop, '| towns', after.towns, '| year', (after.year / 1e6).toFixed(2), 'My');
    console.log(/^The skip has stopped: /.test(seen.notice) && after.skip === null && !after.stop && sawStop && stayed > 8 ? 'THE SKIP STOPPED AND SAID WHY' : 'NOT AS EXPECTED');
  }
  console.log([...new Set(h.log)].filter((x) => !x.includes('ReadPixels')).slice(0, 8).join('\n') || 'console clean');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
