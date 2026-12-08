// "History of this planet", the book, made in a world with a long history, saved, and read back. In a world of
// sixty million years with two hundred countries the book was 207 pages: two chapters in three were "X becomes a
// city", every chapter of the history carried the one date "Year 60.26 million", the cover counted "24 nations" and
// the last page gave one of them 102 settlements, since both were taken from the map's groups of towns and not from
// the simulation's countries (decision 287). Here the world is skipped to an age (ERA, default 8), the book is made
// by `exportBook`, and its text is taken out of the PDF:
//   1. it is a whole PDF, made in reasonable time, of fewer than a hundred pages;
//   2. no kind of chapter (the title with its names taken out) is told more than twenty times, and the kinds that
//      happened more often are told from the whole length of the history;
//   3. the chapters of the history carry many different dates, and no date runs backwards;
//   4. the cover counts the countries that stand, and the last pages list no more than twenty-four of them, each
//      with the towns and people the simulation gives it;
//   5. every letter of every chapter is one the book's type has (nothing turned into "?").
// The same dates are looked at in the chronicle of the page, on a computer and at a phone's width: to the year,
// and none cut off (on a phone a date with a country's own beside it takes several lines of its narrow column, as
// it did before).
// Usage: node bookpage.cjs <out dir>      (ERA=8)
const fs = require('fs'), zlib = require('zlib');
const { open } = require('./h.cjs');
(async () => {
  // (with no folder named, the book goes to a folder of its own under the system's temporary one, not to one called "undefined" here)
  const out = process.argv[2] || require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'book-'));
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', [1280, 720]);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(6000);
  await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, Number(process.env.ERA || 8));
  const t0 = Date.now();
  for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('experiment'); g.update({ panel: 'none', uiHidden: false }); g.actions.goTo('space'); g.setSpeed(0); });
  await pause(8000);
  const w = await page.evaluate(() => {
    const s = __genesis.state, live = s.realms.filter((r) => r.ended < 0);
    const told = s.chronicle.map((id) => s.events[id]).filter((e) => e && e.importance >= 2);
    return { year: s.stats.simYear, began: s.stats.historyBegan, told: told.length, cities: told.filter((e) => / becomes a city$/.test(e.title)).length, cityFrom: Math.min(...told.filter((e) => / becomes a city$/.test(e.title)).map((e) => e.simYear)), cityTo: Math.max(...told.filter((e) => / becomes a city$/.test(e.title)).map((e) => e.simYear)), countries: live.length, groups: s.nations.length, towns: s.settlements.length, realms: live.map((r) => ({ name: r.name, towns: r.towns, pop: r.pop })), odd: [...new Set(told.flatMap((e) => (e.title + ' ' + e.description).match(/[^\x20-\x7e]/g) || []))].join('') };
  });
  console.log(`a world at year ${Math.round(w.year).toLocaleString('en')}, its history begun in year ${Math.round(w.began).toLocaleString('en')}: ${w.told} events the old book would tell, ${w.cities} of them "becomes a city"; ${w.countries} countries stand (the map shows ${w.groups} groups), ${w.towns} towns`);
  if (w.began < 0 || w.countries < 2) wrong('THE WORLD HAS NO HISTORY TO MAKE A BOOK OF');

  const wait = page.waitForEvent('download', { timeout: 300000 }).catch(() => null);
  const t1 = Date.now();
  await page.evaluate(() => __genesis.actions.exportBook());
  const d = await wait;
  if (!d) { wrong('NO BOOK WAS GIVEN TO SAVE'); await h.browser.close(); console.log(`${bad} THINGS WRONG`); return; }
  const path = `${out}/book.pdf`;
  await d.saveAs(path);
  const bytes = fs.readFileSync(path), raw = bytes.toString('latin1');
  const pages = (raw.match(/\/Type\s*\/Page\b/g) || []).length;
  // the text of the pages, line by line as it was set
  const lines = [];
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    let body = Buffer.from(m[1], 'latin1');
    try { body = zlib.inflateSync(body); } catch { /* not packed */ }
    for (const t of body.toString('latin1').matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) lines.push(t[1].replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8))).replace(/\\(.)/g, '$1'));
  }
  const secs = Math.round((Date.now() - t1) / 1000);
  console.log(`1. the book: ${Math.round(bytes.length / 1024)} KB after ${secs} s, ${pages} pages, ${lines.length} lines of text, ${raw.startsWith('%PDF-') && /%%EOF\s*$/.test(raw) ? 'a whole PDF' : 'NOT A WHOLE PDF'}`);
  if (!raw.startsWith('%PDF-') || !/%%EOF\s*$/.test(raw)) wrong('THE BOOK IS NOT A WHOLE PDF');
  if (pages < 3 || pages > 100) wrong(`THE BOOK HAS ${pages} PAGES`);
  if (secs > 60) wrong('THE BOOK TOOK MORE THAN A MINUTE');

  // 2. the chapters: a date in capitals, then a title
  const isDate = (l) => /^YEAR [0-9.,]+( THOUSAND| MILLION| BILLION)?$/.test(l);
  const chapters = [];
  for (let i = 0; i + 1 < lines.length; i++) if (isDate(lines[i])) chapters.push({ date: lines[i], title: lines[i + 1] });
  const kinds = {};
  for (const c of chapters) { const k = c.title.replace(/\p{Lu}[\p{L}'-]*/gu, '*').replace(/\d+/g, '#'); (kinds[k] = kinds[k] || []).push(c); }
  const most = Object.entries(kinds).sort((a, b) => b[1].length - a[1].length);
  console.log(`2. ${chapters.length} chapters of ${most.length} kinds; the commonest: ${most.slice(0, 6).map(([k, v]) => `${v.length} "${k}"`).join(', ')}`);
  if (chapters.length < 30) wrong('THE BOOK HAS FEW CHAPTERS');
  for (const [k, v] of most) if (v.length > 20) wrong(`"${k}" IS TOLD ${v.length} TIMES`);
  const exact = (d) => (/^YEAR [0-9,]+$/.test(d) ? Number(d.slice(5).replace(/,/g, '')) : -1);
  const city = kinds['* becomes a city'] || [];
  if (w.cities > 20) {
    const at = city.map((c) => exact(c.date)).filter((y) => y >= 0);
    const span = at.length ? at[at.length - 1] - at[0] : 0;
    console.log(`   "becomes a city": ${city.length} told of ${w.cities}, from year ${at.length ? at[0].toLocaleString('en') : '?'} to ${at.length ? at[at.length - 1].toLocaleString('en') : '?'} (the world's cities are from year ${Math.floor(w.cityFrom).toLocaleString('en')} to ${Math.floor(w.cityTo).toLocaleString('en')})`);
    if (city.length !== 20) wrong(`OF ${w.cities} CITIES ${city.length} ARE TOLD, NOT 20`);
    if (span < (w.cityTo - w.cityFrom) * 0.9) wrong('THE CITIES TOLD ARE NOT FROM THE WHOLE TIME OF THE CITIES');
    let gap = 0; for (let i = 1; i < at.length; i++) gap = Math.max(gap, at[i] - at[i - 1]);
    if (gap > (w.cityTo - w.cityFrom) * 0.6) wrong(`BETWEEN TWO CITIES TOLD LIE ${gap} YEARS`);
  }

  // 3. the dates
  const inHistory = chapters.filter((c) => exact(c.date) >= w.began);
  const dates = new Set(inHistory.map((c) => c.date));
  let back = 0, last = -1;
  for (const c of inHistory) { const y = exact(c.date); if (y < last) back++; last = y; }
  console.log(`3. ${inHistory.length} chapters are of the history, under ${dates.size} different dates (the first "${inHistory[0] ? inHistory[0].date : ''}", the last "${inHistory.length ? inHistory[inHistory.length - 1].date : ''}"); ${back} dates run backwards`);
  if (inHistory.length < 20 || dates.size < inHistory.length * 0.3) wrong('THE CHAPTERS OF THE HISTORY ARE NOT DATED APART');
  if (back) wrong('DATES RUN BACKWARDS');

  // 4. the countries
  const cover = lines.slice(0, 8).join(' ');
  const counted = (cover.match(/(\d+) nations light/) || [])[1];
  const from = lines.lastIndexOf('The nations');
  const listed = [];
  if (from >= 0) for (let i = from + 1; i + 1 < lines.length; i++) { const m = lines[i + 1].match(/^(\d+) settlements?, about (.+?) people/); if (m) listed.push({ name: lines[i], towns: Number(m[1]), people: m[2] }); }
  const off = listed.filter((l) => { const r = w.realms.find((x) => x.name === l.name && x.towns === l.towns); return !r; });
  console.log(`4. the cover counts ${counted} nations (${w.countries} stand); the last pages list ${listed.length}, the first "${listed[0] ? `${listed[0].name}: ${listed[0].towns} settlements, about ${listed[0].people} people` : ''}"; ${off.length} are not a country of the simulation with that many towns`);
  if (Number(counted) !== w.countries) wrong('THE COVER DOES NOT COUNT THE COUNTRIES THAT STAND');
  if (listed.length < 1 || listed.length > 24) wrong(`${listed.length} COUNTRIES ARE LISTED`);
  if (off.length) wrong(`LISTED AND NOT SO IN THE SIMULATION: ${off.slice(0, 3).map((l) => `${l.name} (${l.towns})`).join(', ')}`);

  // 5. letters
  const marks = chapters.filter((c) => c.title.includes('?')).length;
  console.log(`5. letters beyond the plain ones in the events: ${w.odd ? `"${w.odd}"` : 'none'}; titles with a "?" in the book: ${marks}`);
  if (marks) wrong('A TITLE HAS A LETTER THE BOOK COULD NOT SET');

  // the chronicle of the page
  for (const size of [[1280, 720], [390, 844]]) {
    await page.setViewportSize({ width: size[0], height: size[1] });
    await page.evaluate(() => __genesis.update({ panel: 'none' })); await pause(2500);
    await page.evaluate(() => { const g = __genesis; if (g.state.visit) g.actions.answerVisit(''); g.update({ panel: 'chronicle', catastrophe: null }); }); await pause(5000);
    const rows = await page.evaluate(() => { const els = [...document.querySelectorAll('[class*="_when_"]')].filter((x) => x.getBoundingClientRect().height > 0); const line = els.length ? parseFloat(getComputedStyle(els[0]).lineHeight) || 18 : 18; return { n: els.length, says: els.slice(0, 3).map((x) => x.textContent), different: new Set(els.map((x) => (x.textContent || '').split(' · ')[0])).size, lines: Math.max(0, ...els.map((x) => Math.round(x.getBoundingClientRect().height / line))), over: Math.max(0, ...els.map((x) => x.scrollWidth - x.clientWidth)) }; });
    console.log(`the chronicle at ${size.join(' by ')}: ${rows.n} rows under ${rows.different} different dates, the first "${rows.says[0] || ''}"; the tallest date is ${rows.lines} line${rows.lines === 1 ? '' : 's'}, the widest runs ${rows.over} px over`);
    if (rows.n < 5) wrong('THE CHRONICLE SHOWS FEW ROWS');
    else if (rows.different < Math.min(rows.n, 40) * 0.3) wrong('THE ROWS OF THE CHRONICLE ARE NOT DATED APART');
    if (rows.over > 1) wrong('A DATE OF THE CHRONICLE IS CUT OFF');
    if (out) await page.screenshot({ path: `${out}/book-chronicle-${size[0]}.png`, timeout: 120000 }).catch(() => {});
  }

  // the dates the page writes while the history runs on: under the narration, on a great event's card, in a
  // town's line of the Peoples panel
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => { const g = __genesis; g.update({ panel: 'none' }); g.setSpeed(3); });
  const seen = new Set();
  for (let k = 0; k < 45; k++) {
    await pause(2000);
    const r = await page.evaluate(() => { const g = __genesis, s = g.state; if (s.visit) g.actions.answerVisit(''); if (s.catastrophe) g.update({ catastrophe: null }); if (s.speedIndex !== 3) g.setSpeed(3); return [...document.querySelectorAll('[class*="_feedKick_"], [class*="_narration_"] small')].map((x) => (x.textContent || '').trim()); });
    for (const x of r) seen.add(x);
  }
  await page.evaluate(() => { const g = __genesis; g.setSpeed(0); g.update({ panel: 'peoples' }); });
  await pause(4000);
  const town = await page.evaluate(() => [...document.querySelectorAll('[class*="_when_"]')].map((x) => x.textContent || '').filter((x) => /founded year/i.test(x)).slice(0, 2));
  // the nations of the Peoples panel: each with the towns the simulation gives that country (decision 288)
  const listedNow = await page.evaluate(() => {
    const s = __genesis.state, out = [];
    for (const el of document.querySelectorAll('[class*="_when_"]')) { const m = (el.textContent || '').match(/^(\d+) settlements?, /); const name = el.previousElementSibling ? (el.previousElementSibling.textContent || '').trim() : ''; if (!m || !name) continue; const r = s.realms.find((x) => x.ended < 0 && x.name === name); out.push({ name, says: Number(m[1]), has: r ? r.towns : -1 }); }
    return { rows: out, countries: s.realms.filter((x) => x.ended < 0).length, groups: s.nations.map((n) => n.members.length).sort((a, b) => b - a).slice(0, 3) };
  });
  const offNow = listedNow.rows.filter((r) => r.has >= 0 && r.says !== r.has);
  console.log(`the Peoples panel lists ${listedNow.rows.length} nations of ${listedNow.countries} countries, the first "${listedNow.rows[0] ? `${listedNow.rows[0].name}: ${listedNow.rows[0].says} settlements` : ''}" (the map's largest groups hold ${listedNow.groups.join(', ')} towns); ${offNow.length} are told with other towns than the simulation gives them`);
  if (listedNow.rows.length < 2) wrong('THE PEOPLES PANEL LISTS NO NATIONS');
  if (offNow.length) wrong(`A NATION IS TOLD WITH TOWNS IT DOES NOT HAVE: ${offNow.slice(0, 3).map((r) => `${r.name} says ${r.says}, has ${r.has}`).join('; ')}`);
  const dated = [...seen, ...town];
  console.log(`dates met while the history ran for 90 s: ${dated.length ? dated.slice(0, 6).map((x) => `"${x.slice(0, 90)}"`).join(', ') : 'none'}`);
  const round = dated.filter((x) => /year [0-9.]+ (million|thousand)/i.test(x));
  if (round.length) wrong(`A DATE OF THE HISTORY IS ROUNDED: "${round[0].slice(0, 90)}"`);

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'THE BOOK OF A LONG HISTORY CAN BE READ' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
