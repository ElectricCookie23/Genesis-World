// "Watch the warming", the first task of the mission's last chapter, is a press on the Warming figure in the top
// row. The figure was on the page only once a world had had a bad year or half a degree of warming: a people that
// came to its last chapter without either had a task that could not be done, and fast time locked behind it for
// good. The figure is now shown while that task is the next one. Here, on a phone and a laptop, in a young world
// that has no warming at all: the mission is taken up at its last chapter (a record written to the browser's
// storage, as a returning player has one); the figure is on the page; "Show me" brings it onto the screen; a real
// press of it ticks the task and the figure stays while its card is open; and in Experiment mode, where nothing
// asks for it, it is not shown.
// Usage: node warmingasked.cjs
const SIZES = (process.env.SIZES || '390x844,1280x720').split(',').map((s) => s.split('x').map(Number));
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of SIZES) {
    if (size[0] < 500) process.env.TOUCH = '1'; else delete process.env.TOUCH;
    delete require.cache[require.resolve('./h.cjs')];
    const { open } = require('./h.cjs');
    const Q = '&noadapt&dsize=96&esize=96&eiter=40';
    const h = await open('webgl', Q + '&fresh', size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    await pause(4000);
    const there = () => page.evaluate(() => { const el = document.querySelector('[data-fig="warming"]'); const w = __genesis.state.stats ? __genesis.state.stats.woes : null; return { on: !!el, text: el ? (el.textContent || '').trim() : '', total: w ? w.total : -1, warming: w ? w.warming : 0, mode: __genesis.state.mode }; });
    let a = await there();
    console.log(`${size.join('x')}: in Experiment mode, a young world (bad years ${a.total}, warming ${a.warming.toFixed(2)}): the Warming figure is ${a.on ? 'ON THE PAGE' : 'not on the page'}`);
    if (a.on) wrong('THE FIGURE IS SHOWN WHERE NOTHING ASKS FOR IT AND THERE IS NOTHING TO SHOW');
    await page.evaluate(() => { const seed = new URLSearchParams(location.search).get('seed'); const k = __genesis.bank.CHAPTERS.length - 1; localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter: k, insight: 900, earned: 900, spent: 0, stars: Array(k).fill(2), minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); });
    await h.go(Q);
    await pause(3000);
    await page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.update({ panel: 'none' }); });
    await pause(3000);
    await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); g.setSpeed(0); });
    await pause(2500);
    const camp = await page.evaluate(() => { const c = __genesis.state.campaign; return c ? { chapter: c.chapter, done: c.tasksDone || [], locked: !!c.locked } : null; });
    a = await there();
    console.log(`   in Game mode at chapter ${camp ? camp.chapter + 1 : '?'} (fast time ${camp && camp.locked ? 'locked' : 'free'}): the figure is ${a.on ? 'on the page, "' + a.text + '"' : 'NOT ON THE PAGE'}`);
    if (!camp || camp.chapter !== 8) wrong('THE MISSION WAS NOT TAKEN UP AT ITS LAST CHAPTER');
    if (!a.on) { wrong('THE TASK ASKS FOR A FIGURE THAT IS NOT THERE'); await h.browser.close(); continue; }
    // "Show me", then a real press
    const show = await page.evaluate(() => { const b = document.querySelector('[class*="fieldShow"]'); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
    const tap = (x, y) => (size[0] < 500 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    if (show) { await tap(show.x, show.y); await pause(2500); } else console.log('   (no "Show me" on the page: the figure is looked for as it stands)');
    let at = null;
    for (let k = 0; k < 8; k++) {
      at = await page.evaluate(() => { const el = document.querySelector('[data-fig="warming"]'); if (!el) return null; const r = el.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, t = document.elementFromPoint(x, y); return { x, y, inside: r.left >= -1 && r.right <= innerWidth + 1, onTop: !!t && (t === el || el.contains(t)) }; });
      if (at && at.inside && at.onTop) break;
      await pause(700);
    }
    console.log(`   after "Show me": the figure is ${at && at.inside ? 'on the screen' : 'OFF THE SCREEN'}${at && at.onTop ? ' and on top' : ' AND UNDER SOMETHING'}`);
    if (!at || !at.inside || !at.onTop) wrong('THE FIGURE CANNOT BE PRESSED');
    else {
      await tap(at.x, at.y);
      let done = false;
      for (let k = 0; k < 12 && !done; k++) { await pause(600); done = await page.evaluate(() => (__genesis.state.campaign.tasksDone || []).includes('stars-warming')); }
      console.log(`   pressed: the task "Watch the warming" is ${done ? 'ticked' : 'NOT TICKED'}`);
      if (!done) wrong('THE PRESS DID NOT DO THE TASK');
      await pause(1500);
      const open = await there(), card = await page.evaluate(() => (__genesis.state.figure ? __genesis.state.figure.key : ''));
      await page.evaluate(() => __genesis.update({ figure: null }));
      await pause(1500);
      const after = await there();
      console.log(`   with its card open ("${card}") the figure is ${open.on ? 'still shown' : 'GONE FROM UNDER THE FINGER'}; with the card closed and the task done it is ${after.on ? 'STILL SHOWN' : 'no longer shown'} (nothing to show, nothing asking)`);
      if (!open.on) wrong('THE FIGURE WENT AWAY AT THE PRESS THAT OPENED ITS CARD');
      if (after.on) wrong('THE FIGURE STAYS WHEN NOTHING ASKS FOR IT');
    }
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE WARMING FIGURE IS THERE WHEN THE MISSION ASKS FOR IT' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
