// A great event's card on a phone, in its short form, with a title too long for one line. The short form was
// taken to be of one height; a title of two lines made it twenty pixels higher and its foot ran under an open
// sheet (feedplace.cjs saw it once in a few runs, when such a title happened to come: 2026-12-08). Here a card
// with a long title is put into the feed by hand, on a phone in Experiment mode with the goal's box above it:
//   - with a sheet open (room for one line of title): the card ends above the sheet, its title on one line;
//   - with no sheet (room for all of it): the whole title is shown;
//   - a card with a note of the science, on screens with room for the card and not the note, and one with both.
// Seconds of the world, a minute of the check. Usage: node feedshort.cjs [out dir]     (BASE=... for the published page)
const { open } = require('./h.cjs');
(async () => {
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40&fresh', [390, 844]);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(5000);
  await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && !window.__genesis.state.opening, null, { timeout: 300000 });
  await page.evaluate(() => { const g = __genesis; g.scene.cam.autoOrbit = 0; g.actions.setMode('experiment'); g.actions.trackGoal(''); g.update({ panel: 'none', hintStep: 9, welcome: false }); });
  await pause(3000);
  const card = (title) => page.evaluate((t) => { __genesis.update({ feed: [{ key: 'check', kind: 'moment', eventId: -1, year: 0, until: performance.now() + 600000, title: t, text: 'It says nothing of the world, and stays for as long as it is left where it is.' }] }); }, title);
  const look = () => page.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.height > 2 ? { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) } : null; };
    const b = document.querySelector('[class*="feedCard"] > b'), lh = b ? parseFloat(getComputedStyle(b).lineHeight) : 0;
    return { card: r(document.querySelector('[class*="feedCard"]')), sheet: r(document.querySelector('[class*="side"]')), lines: b && lh ? Math.round(b.getBoundingClientRect().height / lh) : 0, cut: b ? !/^(none|0)$/.test(getComputedStyle(b).webkitLineClamp || 'none') : false, clock: r(document.querySelector('[class*="clock"]')) };
  });
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const LONG = 'The long war of the three river crowns ends at last';
  await page.evaluate(() => __genesis.update({ panel: 'graphs' }));
  await pause(2500);
  await card(LONG); await pause(2000);
  const a = await look();
  if (process.argv[2]) await page.screenshot({ path: `${process.argv[2]}/feedshort-sheet.png`, timeout: 120000 }).catch(() => {});
  console.log(`a sheet open: the card ${a.card ? `stands from ${a.card.top} to ${a.card.bottom}` : 'is not shown'}, the sheet begins at ${a.sheet ? a.sheet.top : '?'}; its title is on ${a.lines} line${a.lines === 1 ? '' : 's'}`);
  if (a.card && a.sheet && a.card.bottom > a.sheet.top + 1) wrong(`THE CARD RUNS ${a.card.bottom - a.sheet.top} UNDER THE SHEET`);
  if (!a.card) wrong('NO CARD UNDER THE GOAL\'S BOX WITH A SHEET OPEN: there is room for the short form there');
  await card('Floods'); await pause(1500);
  const b = await look();
  console.log(`a sheet open, a short title: the card ${b.card ? `stands from ${b.card.top} to ${b.card.bottom}` : 'is not shown'}`);
  if (a.card && !b.card || !a.card && b.card) wrong('A CARD IS SHOWN OR NOT BY THE LENGTH OF ITS TITLE');
  if (b.card && b.sheet && b.card.bottom > b.sheet.top + 1) wrong(`THE CARD RUNS ${b.card.bottom - b.sheet.top} UNDER THE SHEET`);
  await page.evaluate(() => __genesis.update({ panel: 'none' }));
  await pause(2500);
  await card(LONG); await pause(2000);
  const c = await look();
  console.log(`no sheet: the card ${c.card ? `stands from ${c.card.top} to ${c.card.bottom}` : 'is not shown'}; its title is on ${c.lines} lines${c.cut ? ', HELD TO FEWER' : ', whole'}`);
  if (!c.card) wrong('NO CARD WHERE THERE IS ROOM');
  if (c.cut || c.lines < 2) wrong('THE TITLE IS HELD TO FEWER LINES WHERE THERE IS ROOM FOR IT');
  if (c.card && c.clock && c.card.bottom > c.clock.top + 1) wrong('THE CARD RUNS UNDER THE CLOCK');
  // The whole form with its note of the science ("Why it matters") is a hundred pixels higher than without, and
  // more with a long note: on a screen 585 high there is room for the card and not for the note (the page as it
  // was showed both, and the card's foot ran under the clock); on one 844 high there is room for both.
  const n = await page.evaluate(() => __genesis.state.events.length);
  let noted = -1;
  for (let i = 0; i < Math.min(n, 60) && noted < 0; i++) {
    await page.evaluate(([i, t]) => { __genesis.update({ feed: [{ key: 'note' + i, kind: 'moment', eventId: i, year: 0, until: performance.now() + 600000, title: t, text: 'It says nothing of the world, and stays for as long as it is left where it is, which is long.' }] }); }, [i, LONG]);
    await pause(500);
    if (await page.evaluate(() => !!document.querySelector('[class*="feedCard"] [class*="learn"]'))) noted = i;
  }
  if (noted < 0) wrong('NO EVENT OF THIS WORLD HAS A NOTE OF THE SCIENCE: the check cannot tell');
  else for (const high of [585, 640, 844]) {
    await page.setViewportSize({ width: 390, height: high });
    await pause(2500);
    const d = await page.evaluate(() => {
      const c = document.querySelector('[class*="feedCard"]'), l = c && c.querySelector('[class*="learn"]'), k = document.querySelector('[class*="clock"]');
      return { card: c ? [Math.round(c.getBoundingClientRect().top), Math.round(c.getBoundingClientRect().bottom)] : null, note: !!l && l.getBoundingClientRect().height > 2, clock: k ? Math.round(k.getBoundingClientRect().top) : innerHeight };
    });
    console.log(`a screen ${high} high: the card ${d.card ? `stands from ${d.card[0]} to ${d.card[1]}` : 'is not shown'}${d.note ? ', with its note' : ', without its note'}; the clock begins at ${d.clock}`);
    if (!d.card) wrong('NO CARD WHERE THERE IS ROOM');
    else if (d.card[1] > d.clock + 1) wrong(`THE CARD RUNS ${d.card[1] - d.clock} UNDER THE CLOCK`);
    if (high === 844 && !d.note) wrong('THE NOTE IS LEFT OFF WHERE THERE IS ROOM FOR IT');
  }
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  console.log(bad ? `${bad} THINGS WRONG` : 'A CARD OF THE FEED KEEPS TO ITS ROOM, WHATEVER ITS TITLE AND ITS NOTE');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
