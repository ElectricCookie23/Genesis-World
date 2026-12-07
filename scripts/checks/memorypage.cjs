// "The record": the panel of nine views on what the simulation remembers (ui/memory.tsx), pressed through in a
// world with a long history. The world is skipped to an age (ERA, default 8), the panel is opened, and every view
// is reached by a real press on its tab:
//   1. Archive: the index comes, every group of it lists its entries, the first article of every group opens with
//      a title, a box of facts and a text; a name inside an article leads to another article, "back" leads back,
//      "index" to the index; "find by name" narrows the list to the names that hold what was typed;
//   2. Atlas: a map is drawn (not one flat colour), the dial moves it to its first frame and the line under it
//      changes, "play" runs it to the last frame;
//   3. Braid: every nation has a line and a name, no name runs off the picture, "closer" widens it and shows the
//      recent end, a press on a name opens that nation's article;
//   4. Truth and record: a nation's years come, in two columns; another nation chosen brings another history;
//   5. Ancestry: a line from one person back to the first life, newest first; "someone else" is someone else;
//   6. Chronoscope: a town is put back to its founding (the simulation answers for that year) and to the present,
//      and leaving the view puts it back;
//   7. Forecasts: the score and the list;
//   8. What if: "try it" (one herd spared) runs two copies to its end, the two maps and the map of the difference
//      are painted, and what is different is said;
//   9. Documentary: "play" starts a film, its scenes follow one another, "stop" ends it and gives time back.
// In every view: nothing of it wider than the panel, no word "undefined" or "NaN" in what it says, nothing thrown.
// Usage: node memorypage.cjs <out dir> [size, default 1280x720]      (ERA=8; TOUCH=1 with 390x844 for a phone)
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  const size = (process.argv[3] || '1280x720').split('x').map(Number);
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', size);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(6000);
  await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, Number(process.env.ERA || 8));
  const t0 = Date.now();
  for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('experiment'); g.update({ panel: 'none', uiHidden: false }); g.actions.goTo('space'); g.setSpeed(0); });
  await pause(8000);
  const w = await page.evaluate(() => { const s = __genesis.state; return { year: s.stats.simYear, began: s.stats.historyBegan, realms: s.realms.filter((r) => r.ended < 0).length, towns: s.settlements.filter((t) => t.ruined < 0).length, events: s.chronicle.length, mobile: s.mobile }; });
  console.log(`a world at year ${Math.round(w.year).toLocaleString('en')}, its history begun in year ${Math.round(w.began).toLocaleString('en')}: ${w.realms} countries, ${w.towns} towns, ${w.events} events told; the page ${size.join(' by ')}${w.mobile ? ', laid out as on a phone' : ''}`);
  if (w.began < 0 || w.realms < 2) wrong('THE WORLD HAS NO HISTORY TO REMEMBER');

  const state = (f) => page.evaluate(f);
  const until = async (f, ms = 60000, arg) => { const t = Date.now(); for (;;) { const v = await page.evaluate(f, arg).catch(() => null); if (v) return v; if (Date.now() - t > ms) return null; await pause(500); } };
  // a real press on a button of the record panel, found by what it says (or by a function that finds it): brought
  // into view, waited for until it stands still, pressed where it is; says whether it could be pressed
  const press = async (says, nth = 0, exact = true) => {
    let last = null;
    for (let k = 0; k < 40; k++) {
      const at = await page.evaluate(([says, nth, exact]) => {
        const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && /The record/.test(p.querySelector('h2').textContent || '')) || document.body;
        const all = [...panel.querySelectorAll('button, text')].filter((b) => { const t = (b.textContent || '').trim(); return exact ? t === says : t.startsWith(says); });
        const b = all[nth]; if (!b) return null;
        b.scrollIntoView({ block: 'center', inline: 'center' });
        const r = b.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, top = document.elementFromPoint(x, y);
        return { x, y, onTop: !!top && (top === b || b.contains(top) || top.contains(b)), under: top ? (top.className && top.className.baseVal !== undefined ? top.tagName : (top.className || top.tagName)).toString().slice(0, 40) : '' };
      }, [says, nth, exact]);
      if (!at) return { pressed: false, why: 'not there' };
      if (last && Math.abs(last.x - at.x) < 0.5 && Math.abs(last.y - at.y) < 0.5) {
        if (!at.onTop) return { pressed: false, why: 'under ' + at.under };
        await page.mouse.click(at.x, at.y);
        return { pressed: true };
      }
      last = at; await pause(400);
    }
    return { pressed: false, why: 'never stood still' };
  };
  // what the panel shows: its place, what of it reaches past its sides, and the words in it that should not be
  const look = (name) => page.evaluate((name) => {
    const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && /The record/.test(p.querySelector('h2').textContent || ''));
    if (!panel) return null;
    const r = panel.getBoundingClientRect();
    const past = [];
    for (const el of panel.querySelectorAll('*')) {
      if (el.closest('svg') && el.tagName !== 'svg') continue;
      // (a box that scrolls sideways holds what is wider than it on purpose)
      let scrolls = false; for (let p = el.parentElement; p && p !== panel; p = p.parentElement) if (getComputedStyle(p).overflowX === 'auto' || getComputedStyle(p).overflowX === 'scroll') { scrolls = true; break; }
      if (scrolls) continue;
      const q = el.getBoundingClientRect();
      if (q.width < 2 || q.height < 2) continue;
      // (the heading's ribbon begins two points left of the panel's inside on purpose, and is cut off there)
      if (q.right > r.right + 3 || q.left < r.left - 3) past.push(`${el.tagName.toLowerCase()} "${(el.textContent || '').trim().slice(0, 30)}" (${Math.round(q.left)} to ${Math.round(q.right)}, the panel ${Math.round(r.left)} to ${Math.round(r.right)})`);
    }
    const text = (panel.innerText || '');
    const odd = [...new Set((text.match(/[^\n]{0,30}(undefined|NaN|\[object|Infinity|null\b)[^\n]{0,20}/g) || []))];
    const scroll = panel.querySelector('[class*="_scroll_"]');
    return { name, at: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], inside: r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.top >= -1, past: [...new Set(past)].slice(0, 4), odd: odd.slice(0, 4), chars: text.length, sideways: scroll ? scroll.scrollWidth - scroll.clientWidth : 0, pageSideways: document.documentElement.scrollWidth - innerWidth };
  }, name);
  const judge = async (name) => {
    const l = await look(name);
    if (!l) { wrong(`${name}: THE PANEL IS NOT THERE`); return; }
    if (!l.inside) wrong(`${name}: THE PANEL IS NOT WHOLLY ON THE SCREEN (${l.at.join(', ')})`);
    if (l.past.length) wrong(`${name}: REACHES PAST THE PANEL'S SIDES: ${l.past.join('; ')}`);
    if (l.sideways > 2) wrong(`${name}: THE PANEL SCROLLS SIDEWAYS BY ${l.sideways}`);
    if (l.pageSideways > 2) wrong(`${name}: THE PAGE SCROLLS SIDEWAYS BY ${l.pageSideways}`);
    if (l.odd.length) wrong(`${name}: SAYS ${l.odd.map((x) => `"${x}"`).join(', ')}`);
    return l;
  };
  const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/record-${size.join('x')}-${name}.png`, timeout: 120000 }).catch(() => {}); };
  const tab = async (name, id) => {
    const p = await press(name);
    const on = await until((id) => __genesis.state.memTab === id, 8000, id);
    if (!p.pressed || !on) wrong(`THE TAB "${name}" COULD NOT BE PRESSED (${p.why || 'pressed, and the view did not change'})`);
    if (!on) await page.evaluate((id) => __genesis.update({ panel: 'archive', memTab: id }), id);
    await pause(1200);
  };
  // whether a canvas of the panel has a picture on it: how many different colours among a grid of its points
  const colours = (nth) => page.evaluate((nth) => {
    const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && /The record/.test(p.querySelector('h2').textContent || ''));
    const cv = panel ? panel.querySelectorAll('canvas')[nth] : null; if (!cv) return -1;
    const ctx = cv.getContext('2d'); if (!ctx) return -2;
    const seen = new Set();
    for (let y = 4; y < cv.height; y += Math.max(3, Math.floor(cv.height / 24))) for (let x = 4; x < cv.width; x += Math.max(3, Math.floor(cv.width / 48))) { const d = ctx.getImageData(x, y, 1, 1).data; seen.add((d[0] >> 3) << 10 | (d[1] >> 3) << 5 | (d[2] >> 3)); }
    return seen.size;
  }, nth);

  // (a ship that came at the end of the skip waits for an answer in a card that lies over an open sheet on a phone,
  // on purpose, for three quarters of a minute: it is let pass, as "keep still" does)
  const ship = await page.evaluate(() => { const g = __genesis; if (!g.state.visit) return ''; const t = g.state.visit.title; g.actions.answerVisit(''); return t; });
  if (ship) console.log(`(a ship was waiting for an answer, "${ship}": let pass)`);
  await page.evaluate(() => __genesis.update({ panel: 'archive', memTab: 'archive', memTrail: [], memArticle: null }));
  await pause(4000);

  // ---- 1. the archive
  const index = await until(() => { const i = __genesis.state.memIndex; return i ? i.map((g) => ({ kind: g.kind, label: g.label, n: g.entries.length, first: g.entries.length ? g.entries[g.entries.length - 1].name : '' })) : null; }, 60000);
  if (!index) wrong('1. NO INDEX OF THE ARCHIVE CAME');
  else {
    console.log(`1. the archive's index: ${index.map((g) => `${g.n.toLocaleString('en')} ${g.label}`).join(', ')}`);
    await judge('the index');
    await shot('index');
    for (const g of index) {
      const p = await press(g.label, 0, false);
      if (!p.pressed) { wrong(`the group "${g.label}" COULD NOT BE PRESSED (${p.why})`); continue; }
      await pause(700);
      if (!g.n) continue;
      const q = await press(g.first);
      const a = q.pressed ? await until(() => { const s = __genesis.state, a = s.memArticle, t = s.memTrail[s.memTrail.length - 1]; return a && t && a.ref.kind === t.kind && a.ref.id === t.id ? { title: a.title, label: a.label, box: a.box.length, body: a.body.length, words: a.body.map((p) => p.map((x) => (typeof x === 'string' ? x : 'text' in x ? x.text : '')).join('')).join(' ').length, links: a.body.reduce((n, p) => n + p.filter((x) => typeof x !== 'string' && 'to' in x).length, 0), kind: a.ref.kind, living: a.ref.kind === 'person' && !a.box.some((r) => r.key === 'Died') } : null; }, 30000) : null;
      if (!a) { wrong(`${g.label}: THE ARTICLE "${g.first}" DID NOT OPEN (${q.why || 'pressed, nothing came'})`); await page.evaluate(() => __genesis.update({ memTrail: [], memArticle: null })); continue; }
      await pause(500);
      const l = await judge(`the article "${a.title}" (${g.label})`);
      console.log(`   ${g.label}: "${a.title}", ${a.label}: ${a.box} facts, ${a.body} paragraphs of ${a.words} letters, ${a.links} names that lead on`);
      // (one still living may have facts and nothing told yet: no event is kept for an ordinary succession, nor for
      // the wedding or the quarrel of a lesser country in a crowded world. That is the record as it stands, and is
      // said and not counted. One who is dead and has nothing told is a fault, as is any other empty article:
      // decision 302 found rulers left behind by countries that were no more.)
      if (a.title && a.living && a.box >= 3 && a.body === 0) console.log(`   (${g.label}: "${a.title}" is living and nothing is told of them yet: the article is its facts)`);
      else if (!a.title || a.box === 0 || a.body === 0 || a.words < 20) wrong(`${g.label}: THE ARTICLE "${a.title}" IS NEARLY EMPTY`);
      if (g.kind === 'nation') await shot('article');
      const back = await press('to the index');
      const home = back.pressed ? await until(() => __genesis.state.memTrail.length === 0, 8000) : null;
      if (!home) { wrong(`${g.label}: "to the index" DID NOT LEAD BACK (${back.why || 'pressed'})`); await page.evaluate(() => __genesis.update({ memTrail: [], memArticle: null })); }
      await pause(500);
    }
    // from one article to the next by a name in its text, and back
    const nat = index.find((g) => g.kind === 'nation');
    if (nat && nat.n) {
      await press(nat.label, 0, false); await pause(600);
      await press(nat.first);
      const first = await until(() => { const s = __genesis.state; return s.memArticle && s.memTrail.length === 1 && s.memArticle.ref.id === s.memTrail[0].id ? s.memArticle.title : null; }, 30000);
      const led = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && /The record/.test(p.querySelector('h2').textContent || ''));
        const b = panel ? [...panel.querySelectorAll('[class*="_article_"] button, [class*="_kv_"] button')][0] : null; if (!b) return null;
        b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, says: (b.textContent || '').trim() };
      });
      if (!first || !led) wrong(`THE ARTICLE OF "${nat.first}" HAS NO NAME THAT LEADS ON`);
      else {
        await pause(600);
        const at = await page.evaluate((says) => { const b = [...document.querySelectorAll('[class*="_article_"] button, [class*="_kv_"] button')].find((x) => (x.textContent || '').trim() === says); const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; }, led.says);
        await page.mouse.click(at.x, at.y);
        const second = await until(() => { const s = __genesis.state; return s.memArticle && s.memTrail.length === 2 && s.memArticle.ref.id === s.memTrail[1].id && s.memArticle.ref.kind === s.memTrail[1].kind ? s.memArticle.title : null; }, 30000);
        await pause(500);
        const b1 = await press('back');
        const again = b1.pressed ? await until(() => { const s = __genesis.state; return s.memArticle && s.memTrail.length === 1 && s.memArticle.ref.id === s.memTrail[0].id ? s.memArticle.title : null; }, 30000) : null;
        console.log(`   from "${first}" by the name "${led.says}" to ${second ? `"${second}"` : 'NOTHING'}, and back to ${again ? `"${again}"` : 'NOTHING'}`);
        if (!second) wrong('A NAME IN AN ARTICLE DID NOT LEAD TO ITS ARTICLE');
        if (again !== first) wrong('"back" DID NOT LEAD BACK TO THE FIRST ARTICLE');
      }
      await page.evaluate(() => __genesis.update({ memTrail: [], memArticle: null }));
      await pause(800);
      // find by name
      const part = nat.first.slice(0, 4).toLowerCase();
      await press(nat.label, 0, false); await pause(400);
      const typed = await page.evaluate(() => { const i = document.querySelector('input[type="search"][placeholder="find by name"]'); if (!i) return false; i.scrollIntoView({ block: 'center' }); i.focus(); return true; });
      if (!typed) wrong('NO "find by name"');
      else {
        await page.keyboard.type(part, { delay: 60 });
        await pause(900);
        const found = await page.evaluate(() => { const e = document.querySelector('[class*="_entries_"]'); return e ? [...e.querySelectorAll('button')].map((b) => (b.textContent || '').trim()) : []; });
        const all = found.every((n) => n.toLowerCase().includes(part));
        console.log(`   "${part}" typed into "find by name": ${found.length} of ${nat.n} names shown${all ? ', each holding it' : ', NOT ALL HOLDING IT'}`);
        if (!found.length || !all || found.length > nat.n) wrong('"find by name" DOES NOT NARROW THE LIST TO THE NAMES THAT HOLD WHAT WAS TYPED');
        for (let k = 0; k < part.length; k++) await page.keyboard.press('Backspace');
      }
    }
  }

  // ---- 2. the atlas
  await tab('Atlas', 'atlas');
  const atlas = await until(() => { const a = __genesis.state.memAtlas; return a ? { frames: a.frames.length, nations: a.nations.length, step: a.step } : null; }, 90000);
  if (!atlas) wrong('2. NO ATLAS CAME');
  else {
    await pause(1500);
    const line = () => page.evaluate(() => { const c = document.querySelector('[class*="_side_"] canvas'); const d = c && c.parentElement ? [...c.parentElement.children].find((x) => /nations?, \d+ towns/.test(x.textContent || '')) : null; return d ? (d.textContent || '').trim() : ''; });
    const last = await line(), c1 = await colours(0);
    const setDial = (v) => page.evaluate((v) => { const i = document.querySelector('[class*="_side_"] input[type="range"]'); if (!i) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, String(v)); i.dispatchEvent(new Event('input', { bubbles: true })); return true; }, v);
    await setDial(0); await pause(900);
    const first = await line(), c0 = await colours(0);
    console.log(`2. the atlas: ${atlas.frames} frames, ${atlas.nations} nations in all, a frame every ${atlas.step} years; the last frame "${last.slice(0, 70)}" (${c1} colours on the map), the first "${first.slice(0, 70)}" (${c0} colours)`);
    if (c1 < 8) wrong('THE MAP OF THE ATLAS IS NOT DRAWN');
    if (!last || !first || last === first) wrong('THE DIAL OF THE ATLAS DOES NOT CHANGE THE FRAME');
    const p = await press('play');
    await pause(Math.min(60000, atlas.frames * 160 + 4000));
    const end = await line(), label = await page.evaluate(() => { const b = [...document.querySelectorAll('[class*="_side_"] button')].find((x) => /^(play|pause)$/.test((x.textContent || '').trim())); return b ? b.textContent.trim() : ''; });
    console.log(`   "play" pressed: after ${Math.round(Math.min(60000, atlas.frames * 160 + 4000) / 1000)} s the frame is "${end.slice(0, 60)}", the button says "${label}"`);
    if (!p.pressed || end === first) wrong('"play" DOES NOT RUN THE ATLAS');
    const lang = await press('by nation');
    await pause(700);
    const c2 = await colours(0);
    if (!lang.pressed || c2 < 8) wrong('"by nation" COULD NOT BE PRESSED, OR THE MAP BY LANGUAGE IS NOT DRAWN');
    await judge('the atlas');
    await shot('atlas');
  }

  // ---- 3. the braid
  await tab('Braid', 'braid');
  const braid = await until(() => { const b = __genesis.state.memBraid; return b ? { lanes: b.lanes.length, living: b.lanes.filter((l) => l.to < 0).length, from: b.from, to: b.to, name: b.lanes.filter((l) => l.to < 0).slice(-1)[0].name } : null; }, 90000);
  if (!braid) wrong('3. NO BRAID CAME');
  else {
    await pause(1200);
    const pic = () => page.evaluate(() => {
      const svg = document.querySelector('[class*="_side_"] svg'); if (!svg) return null;
      const box = svg.parentElement, r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      // (a nation's name is written at 10, a year of the scale at 9)
      const names = [...svg.querySelectorAll('text')].filter((t) => t.getAttribute('font-size') === '10');
      let off = 0, worst = '';
      for (const t of names) { const b = t.getBBox(); if (b.x + b.width > vb.width + 0.5) { off++; if (!worst) worst = `${t.textContent} (to ${Math.round(b.x + b.width)} of ${vb.width})`; } }
      return { w: Math.round(r.width), h: Math.round(r.height), vw: vb.width, vh: vb.height, lines: svg.querySelectorAll('line[stroke-linecap="round"]').length, names: names.length, off, worst, boxW: box.clientWidth, scrollW: box.scrollWidth, scrollLeft: Math.round(box.scrollLeft), dots: svg.querySelectorAll('circle').length, small: Math.round((r.width / vb.width) * 100) / 100 };
    });
    const p0 = await pic();
    console.log(`3. the braid: ${braid.lanes} nations (${braid.living} living) over ${Math.round(braid.to - braid.from).toLocaleString('en')} years: ${p0 ? `${p0.lines} lines, ${p0.names} names, ${p0.dots} dots, drawn ${p0.w} by ${p0.h} (${p0.small} of its own size)` : 'NO PICTURE'}`);
    const drawn = await state(() => __genesis.state.memBraid.lanes.length); // (the braid is asked for again when the view is opened: counted as it is now)
    if (!p0 || p0.lines !== drawn || p0.names !== drawn) wrong(`NOT EVERY NATION HAS ITS LINE AND ITS NAME IN THE BRAID (${drawn} nations)`);
    if (p0 && p0.off) wrong(`${p0.off} NAMES OF THE BRAID RUN OFF ITS PICTURE: ${p0.worst}`);
    await judge('the braid');
    await shot('braid');
    const c = await press('closer');
    await pause(900);
    const p1 = await pic();
    console.log(`   "closer" pressed: the picture ${p1 ? `${p1.w} wide in a box of ${p1.boxW}, scrolled to ${p1.scrollLeft} of ${p1.scrollW - p1.boxW}` : 'GONE'}`);
    if (!c.pressed || !p1 || p1.vw <= p0.vw) wrong('"closer" DOES NOT WIDEN THE BRAID');
    else if (p1.scrollW > p1.boxW + 4 && p1.scrollLeft < (p1.scrollW - p1.boxW) * 0.9) wrong('THE BRAID, WIDENED, DOES NOT SHOW ITS RECENT END');
    await judge('the braid, closer');
    const n = await press(braid.name, 0, true);
    const art = n.pressed ? await until(() => { const s = __genesis.state; return s.memTab === 'archive' && s.memArticle && s.memTrail.length && s.memArticle.ref.id === s.memTrail[s.memTrail.length - 1].id ? s.memArticle.title : null; }, 30000) : null;
    console.log(`   a press on the name "${braid.name}": ${art ? `the article "${art}"` : `NOTHING (${n.why || 'pressed'})`}`);
    if (!art) wrong('A NAME OF THE BRAID DOES NOT OPEN ITS ARTICLE');
    await page.evaluate(() => __genesis.update({ memTrail: [], memArticle: null }));
    await pause(600);
  }

  // ---- 4. truth and record
  await tab('Truth and record', 'records');
  const rec = () => until(() => { const r = __genesis.state.memRecords; return r ? { nation: r.nation, name: r.name, by: r.historian, n: r.entries.length, both: r.entries.filter((e) => e.truth && e.record).length, madeUp: r.entries.filter((e) => e.slant === 'made up').length, left: r.entries.filter((e) => e.slant === 'forgotten').length } : null; }, 60000);
  const r1 = await rec();
  if (!r1) wrong('4. NO HISTORY OF A NATION CAME');
  else {
    await pause(800);
    const rows = await page.evaluate(() => { const rows = [...document.querySelectorAll('[class*="_side_"] [class*="_split_"]')]; const f = rows[0]; if (!f) return { n: 0 }; const a = f.children[0].getBoundingClientRect(), b = f.children[1].getBoundingClientRect(); return { n: rows.length, beside: b.left >= a.right - 1, under: b.top >= a.bottom - 1, wa: Math.round(a.width), wb: Math.round(b.width) }; });
    console.log(`4. truth and record: "${r1.name}" as written by ${r1.by}: ${r1.n} years, ${r1.both} told by both, ${r1.left} left out, ${r1.madeUp} made up; shown in ${rows.n} rows, the record ${rows.beside ? 'beside' : rows.under ? 'under' : 'ON'} the truth (${rows.wa} and ${rows.wb} wide)`);
    if (r1.n === 0 || rows.n !== r1.n) wrong('THE YEARS OF THE NATION ARE NOT ALL SHOWN');
    if (!rows.beside && !rows.under) wrong('TRUTH AND RECORD LIE ON EACH OTHER');
    await judge('truth and record');
    await shot('records');
    const other = await page.evaluate((now) => { const sel = document.querySelector('[class*="_side_"] select'); if (!sel) return null; const o = [...sel.options].find((o) => Number(o.value) !== now && Number(o.value) >= 0); if (!o) return null; sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); return { id: Number(o.value), name: o.textContent }; }, r1.nation);
    const r2 = other ? await until((id) => { const r = __genesis.state.memRecords; return r && r.nation === id ? { name: r.name, n: r.entries.length } : null; }, 60000, other.id) : null;
    console.log(`   another nation chosen: ${r2 ? `"${r2.name}", ${r2.n} years` : 'NOTHING CAME'}`);
    if (!r2) wrong('ANOTHER NATION CHOSEN BRINGS NO HISTORY');
    await judge('truth and record, another nation');
  }

  // ---- 5. ancestry
  await tab('Ancestry', 'ancestry');
  const anc = () => until(() => { const a = __genesis.state.memAncestry; return a ? { name: a.name, town: a.town, n: a.steps.length, kinds: [...new Set(a.steps.map((s) => s.kind))], order: a.steps.every((s, i) => i === 0 || s.year <= a.steps[i - 1].year + 1e-6), first: a.steps[a.steps.length - 1].kind, lastYear: a.steps[a.steps.length - 1].year, refs: a.steps.filter((s) => s.ref).length } : null; }, 60000);
  const a1 = await anc();
  if (!a1) wrong('5. NO LINE OF ANCESTRY CAME');
  else {
    await pause(600);
    console.log(`5. ancestry: ${a1.name} of ${a1.town}: ${a1.n} steps (${a1.kinds.join(', ')}), ${a1.order ? 'newest first' : 'NOT IN ORDER'}, ending at "${a1.first}" in year ${Math.round(a1.lastYear).toLocaleString('en')}; ${a1.refs} steps lead to an article`);
    if (!a1.order) wrong('THE LINE OF ANCESTRY IS NOT IN ORDER OF TIME');
    if (a1.first !== 'life') wrong('THE LINE OF ANCESTRY DOES NOT END AT THE FIRST LIFE');
    await judge('ancestry');
    await shot('ancestry');
    await page.evaluate(() => { __genesis.state.memAncestryWas = __genesis.state.memAncestry; });
    const e = await press('someone else');
    const a2 = e.pressed ? await until(() => { const s = __genesis.state; return s.memAncestry && s.memAncestry !== s.memAncestryWas ? s.memAncestry.name : null; }, 60000) : null;
    console.log(`   "someone else": ${a2 ? a2 : `NOBODY (${e.why || 'pressed'})`}`);
    if (!a2) wrong('"someone else" BRINGS NOBODY');
    else if (a2 === a1.name) console.log('   (the same name again: two people of one name)');
  }

  // ---- 6. the chronoscope
  await tab('Chronoscope', 'chronoscope');
  const ch = await until(() => { const s = __genesis.state, c = s.chrono, p = s.memPlace; const t = c ? s.settlements.find((x) => x.id === c.id) : null; return c && t && p && p.id === c.id ? { id: c.id, name: t.name, founded: t.founded, year: c.year, phase: p.phase, pop: p.pop, era: p.era } : null; }, 60000);
  if (!ch) wrong('6. THE CHRONOSCOPE CHOSE NO TOWN, OR NO ANSWER CAME FOR IT');
  else {
    const f = await press('its founding');
    const then = f.pressed ? await until((id) => { const s = __genesis.state, c = s.chrono, p = s.memPlace, t = s.settlements.find((x) => x.id === id); return c && p && t && p.id === id && Math.abs(c.year - t.founded) < 1 && Math.abs(p.year - t.founded) < 2 ? { phase: p.phase, pop: p.pop, era: p.era, note: p.note, owner: p.ownerName } : null; }, 60000, ch.id) : null;
    console.log(`6. the chronoscope: ${ch.name}, now a ${ch.phase} of about ${Math.round(ch.pop * 1000).toLocaleString('en')} (${ch.era}); at its founding in year ${Math.round(ch.founded).toLocaleString('en')}: ${then ? `a ${then.phase}, ${then.note}, about ${Math.round(then.pop * 1000).toLocaleString('en')} (${then.era}), under ${then.owner || 'no nation'}` : `NO ANSWER (${f.why || 'pressed'})`}`);
    if (!then) wrong('THE CHRONOSCOPE DOES NOT GO BACK TO THE FOUNDING');
    else if (then.pop > ch.pop * 1.001 && then.phase === ch.phase) console.log('   (the town was no smaller at its founding than now)');
    await pause(500);
    await judge('the chronoscope');
    await shot('chronoscope');
    const pr = await press('the present');
    const nowAgain = pr.pressed ? await until(() => { const s = __genesis.state; return s.chrono && s.memPlace && Math.abs(s.chrono.year - s.stats.simYear) < 2 && Math.abs(s.memPlace.year - s.stats.simYear) < 3; }, 60000) : null;
    if (!nowAgain) wrong(`"the present" DOES NOT BRING THE TOWN BACK (${pr.why || 'pressed'})`);
  }

  // ---- 7. forecasts (and with the change of view the chronoscope lets its town go)
  await tab('Forecasts', 'forecasts');
  const let_go = await until(() => __genesis.state.chrono === null, 8000);
  if (ch && !let_go) wrong('LEAVING THE CHRONOSCOPE DID NOT PUT ITS TOWN BACK');
  const fc = await until(() => { const f = __genesis.state.memForecasts; return f ? { n: f.forecasts.length, reckoned: f.reckoned, guessed: f.guessed, open: f.forecasts.filter((x) => x.outcome === 'open').length } : null; }, 60000);
  if (!fc) wrong('7. NO FORECASTS CAME');
  else {
    await pause(600);
    const shown = await page.evaluate(() => document.querySelectorAll('[class*="_side_"] [class*="_goal_"]').length);
    console.log(`7. forecasts: ${fc.n} made, ${fc.open} not yet settled; reckoned ${fc.reckoned[0]} of ${fc.reckoned[0] + fc.reckoned[1]} true, guessed ${fc.guessed[0]} of ${fc.guessed[0] + fc.guessed[1]}; ${shown} shown`);
    if (shown !== fc.n) wrong('NOT EVERY FORECAST IS SHOWN');
    await judge('forecasts');
    await shot('forecasts');
  }

  // ---- 8. what if
  await tab('What if', 'whatif');
  await judge('what if, before');
  const t8 = Date.now();
  const tr = await press('try it');
  const begun = tr.pressed ? await until(() => { const s = __genesis.state; return s.whatIf ? { from: s.whatIf.from, to: s.whatIf.to, kind: s.whatIf.change.kind } : s.whatIfProblem ? { problem: s.whatIfProblem } : null; }, 120000) : null;
  if (!begun) wrong(`8. "try it" STARTED NOTHING (${tr.why || 'pressed'})`);
  else if (begun.problem) wrong(`8. "try it": "${begun.problem}"`);
  else {
    let done = null, seen = [];
    for (let k = 0; k < 240; k++) { await pause(5000); const s = await state(() => { const w = __genesis.state.whatIf; return w ? { p: w.progress, done: w.done } : null; }); if (!s) break; if (k % 6 === 0) seen.push(Math.round(s.p * 100)); if (s.done) { done = s; break; } }
    const secs = Math.round((Date.now() - t8) / 1000);
    if (!done) { wrong(`8. THE TWO COPIES DID NOT COME TO THEIR END IN ${secs} s (progress ${seen.join(', ')}%)`); await page.evaluate(() => __genesis.actions.whatIf(-1)); }
    else {
      await pause(2500);
      const wi = await state(() => { const s = __genesis.state, w = s.whatIf, m = s.whatIfMaps; return { from: w.from, to: w.to, with: w.with, without: w.without, differences: w.differences, spread: w.spread.length, heat: m ? m.heat.length : -1, last: w.spread.length ? w.spread[w.spread.length - 1].share : -1, now: s.stats.simYear }; });
      const ca = await colours(0), cb = await colours(1), cc = await colours(2);
      console.log(`8. what if one herd is spared: two copies from year ${Math.round(wi.from).toLocaleString('en')} to ${Math.round(wi.to).toLocaleString('en')} (now ${Math.round(wi.now).toLocaleString('en')}) in ${secs} s; with ${wi.with.species} kinds and ${Math.round(wi.with.animals).toLocaleString('en')} animals, without ${wi.without.species} and ${Math.round(wi.without.animals).toLocaleString('en')}; ${wi.differences.length} differences said ("${(wi.differences[0] || '').slice(0, 70)}"); ${wi.spread} checkpoints, ${wi.heat} maps of the difference, at the end ${Math.round(wi.last * 100)}% of the planet differs; colours on the three maps ${ca}, ${cb}, ${cc}`);
      if (ca < 6 || cb < 6 || cc < 3) wrong('A MAP OF THE WHAT-IF IS NOT PAINTED');
      if (!wi.differences.length) wrong('NOTHING IS SAID OF WHAT IS DIFFERENT');
      if (wi.heat !== wi.spread) wrong('THE MAPS OF THE DIFFERENCE AND ITS CHECKPOINTS ARE NOT AS MANY');
      await judge('what if, done');
      await shot('whatif');
    }
  }

  // ---- 9. the documentary
  await tab('Documentary', 'film');
  await judge('the documentary');
  const before = await state(() => ({ speed: __genesis.state.speedIndex, year: __genesis.state.stats.simYear }));
  const pl = await press('play', 0);
  const film = pl.pressed ? await until(() => { const f = __genesis.state.film; return f ? { shots: f.shots.length, minutes: f.minutes, first: f.shots[0].title, seconds: f.shots.map((s) => s.seconds) } : null; }, 20000) : null;
  const began = Date.now();
  if (!film) wrong(`9. "play" STARTED NO FILM (${pl.why || 'pressed'})`);
  else {
    await pause(3000);
    const words = () => page.evaluate(() => { const el = document.querySelector('[class*="_filmWords_"]'); if (!el) return null; const r = el.getBoundingClientRect(), h1 = el.querySelector('h1'), p = el.querySelector('p'); const q = p ? p.getBoundingClientRect() : r; return { title: h1 ? h1.textContent : '', inside: r.left >= -1 && r.right <= innerWidth + 1 && q.bottom <= innerHeight + 1, cut: h1 ? h1.scrollWidth > h1.clientWidth + 2 : false, panel: __genesis.state.panel, index: __genesis.state.film ? __genesis.state.film.index : -1 }; });
    const w0 = await words();
    await shot('film');
    await pause(24000);
    const w1 = await words();
    // (which scene the plan puts at this second: the picture under a software renderer takes seconds, the clock does not)
    const secs = (Date.now() - began) / 1000;
    let due = 0, sum = 0; for (let i = 0; i < film.seconds.length; i++) { sum += film.seconds[i]; if (secs >= sum) due = i + 1; }
    console.log(`9. the documentary: one minute, ${film.shots} scenes of ${film.seconds.map((x) => Math.round(x)).join(', ')} s (the first "${film.first}"); on the picture "${w0 ? w0.title : 'NOTHING'}"${w0 && !w0.inside ? ', NOT WHOLLY ON THE SCREEN' : ''}; ${Math.round(secs)} s in, scene ${w1 ? w1.index + 1 : '?'} (the plan: scene ${due + 1}): "${w1 ? w1.title : 'NOTHING'}"`);
    if (!w0 || !w0.title) wrong('THE FILM SHOWS NO WORDS');
    if (w0 && (!w0.inside || w0.cut)) wrong('THE WORDS OF THE FILM ARE NOT WHOLLY ON THE SCREEN');
    if (!w1 || w1.index < 1) wrong('THE FILM DOES NOT GO ON TO ITS NEXT SCENE');
    else if (Math.abs(w1.index - due) > 1) wrong('THE FILM IS NOT AT THE SCENE ITS PLAN PUTS AT THIS SECOND');
    const stop = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'stop'); if (!b) return null; const r = b.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, top = document.elementFromPoint(x, y); return { x, y, onTop: top === b || b.contains(top) }; });
    if (!stop || !stop.onTop) wrong('"stop" OF THE FILM CANNOT BE PRESSED');
    else await page.mouse.click(stop.x, stop.y);
    const ended = await until(() => __genesis.state.film === null, 8000);
    const after = await state(() => ({ speed: __genesis.state.speedIndex, year: __genesis.state.stats.simYear }));
    console.log(`   "stop" pressed: the film ${ended ? 'ended' : 'STILL PLAYS'}; the speed of time ${after.speed === before.speed ? 'as it was' : `NOW ${after.speed}, WAS ${before.speed}`}; the year ${Math.abs(after.year - before.year) < 1 ? 'as it was' : 'moved by ' + Math.round(after.year - before.year)}`);
    if (!ended) { wrong('THE FILM DID NOT STOP'); await page.evaluate(() => __genesis.actions.stopFilm()); }
    if (after.speed !== before.speed) wrong('THE SPEED OF TIME IS NOT GIVEN BACK AFTER THE FILM');
    if (Math.abs(after.year - before.year) >= 1) wrong('TIME DID NOT STAND STILL WHILE THE FILM PLAYED');
  }

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels') && !x.includes('willReadFrequently')); // (the second is this check reading the maps back)
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 4).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'THE RECORD CAN BE READ IN ALL ITS NINE VIEWS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 800)); process.exit(1); });
