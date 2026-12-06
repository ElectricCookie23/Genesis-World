// The mission played from its first card as far as it goes, with each chapter's fieldwork done the way its own lines
// say and by real presses: "Show me" and a press on the figure it rings; a tab, or a list and the line of it that
// opens the panel; the Lab, a change, a prediction and a tap on the planet; the chronicle and an entry of the kind
// asked for; an animal tapped on the ground; a species in the tree; a country's name on the planet; a thing in the
// sky. On a phone by default, the hardest place to do them. Fast time is locked until a chapter's three tasks are
// done and they are done in order, so one that cannot be done stops the game: this play says where, and why (what
// the world or the page did not have). After the tasks it skips ahead as a player may, answers every card, and goes
// on to the next chapter. Where a task cannot be done at once it lets time run, as a player would wait, and tries
// again; a task not done after WAIT minutes ends the play.
// Usage: node fieldplay.cjs <out dir>     (SIZE=1280x720, MINUTES=60 for the whole play, WAIT=4, ERA=9 to begin late, FROM=5 to take the mission up at a chapter, NATION=small)
const size = (process.env.SIZE || '390x844').split('x').map(Number);
if (size[0] < 500 && !process.env.TOUCH) process.env.TOUCH = '1';
const { open } = require('./h.cjs');
const LIMIT = Number(process.env.MINUTES || 60) * 60000, WAIT = Number(process.env.WAIT || 4) * 60000;

(async () => {
  const out = process.argv[2];
  const era = Number(process.env.ERA || 0);
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40' + (era ? '' : '&fresh'), size);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  // (a page that stops answering is a finding, not a reason to wait for ever, and not the end of the play either:
  // a question not answered in two minutes is waited on for ten more. If the answer comes, the play says how long
  // the page was away and what its own thread was held by (the browser's record of its long turns, kept from the
  // page's first moment), and goes on; if not, the play ends there.)
  const ask = page.evaluate.bind(page);
  const stalls = [], opened = Date.now();
  const within = (p, ms) => { let timer; return Promise.race([p, new Promise((r) => { timer = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(timer)); };
  page.evaluate = async (fn, arg) => {
    const from = Date.now(), p = ask(fn, arg).then((v) => ({ v }), (e) => ({ e }));
    let r = await within(p, 120000);
    if (!r) {
      r = await within(p, 600000);
      if (!r) throw new Error(`THE PAGE DID NOT ANSWER IN TWELVE MINUTES, asked: ${String(fn).replace(/\s+/g, ' ').slice(0, 160)}`);
      const away = Math.round((Date.now() - from) / 1000);
      const long = await within(ask(() => (window.__long || []).slice(-5).map((x) => `${Math.round(x.dur / 1000)} s from ${Math.round(x.at / 1000)} s`)).catch(() => []), 60000) || [];
      let what = 'beginning'; try { what = doing; } catch { /* asked before the play began */ }
      stalls.push(away);
      console.log(`      THE PAGE DID NOT ANSWER FOR ${away} s (${what}; ${((Date.now() - opened) / 60000).toFixed(1)} minutes after the page was opened); the long turns of its own thread, the last five: ${long.length ? long.join('; ') : 'none of over three seconds on record'}`);
    }
    if (r.e) throw r.e;
    return r.v;
  };
  // (the page's own record of the turns of its thread that took over three seconds, and since when)
  const watch = () => ask(() => { if (window.__long) return; window.__long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 3000) window.__long.push({ at: e.startTime, dur: e.duration }); }).observe({ entryTypes: ['longtask'] }); } catch { /* a browser without it */ } }).catch(() => {});
  await pause(6000);
  // (FROM=5: the mission is taken up at that chapter, as a player returning to it would find it: the page keeps the
  // mission in the browser's storage by the world's seed, so a record is written there and the page opened again.
  // For trying the later chapters without a quarter of an hour of the earlier ones.)
  const fromCh = Number(process.env.FROM || 0);
  if (fromCh > 1) {
    await ask((k) => { const seed = new URLSearchParams(location.search).get('seed'); localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter: k, insight: 900, earned: 900, spent: 0, stars: Array(k).fill(2), minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); location.reload(); }, fromCh - 1).catch(() => {});
    await pause(4000);
    await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && !window.__genesis.state.opening, null, { timeout: 300000 });
    await page.evaluate(() => { const g = __genesis; g.scene.cam.autoOrbit = 0; g.actions.setSlowOnEvents(false); if (g.state.welcome) { g.actions.setMode('experiment'); g.update({ panel: 'none' }); } });
    await pause(4000);
    console.log(`the mission taken up at chapter ${fromCh}`);
  }
  // (ERA=9: the world is first run on to a late age, so that the mission finds its objectives already met and the
  // play is of the fieldwork alone, all 27 tasks in a world that has towns, countries and ships in the sky)
  if (era) {
    await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
    const from = Date.now();
    for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? { top: s.topEra ?? -1, skip: s.skipTo ?? null } : null; }); if ((st && st.skip === null) || Date.now() - from > 40 * 60000) { console.log(`skipped to age ${st ? st.top : '?'} in ${((Date.now() - from) / 60000).toFixed(1)} minutes`); break; } }
  }
  // (a press that the page never takes ends the play with a reason: a tap that fell on a list of choices drawn by
  // the browser itself, which a browser without a screen never closes, held a play for ever)
  const tap = async (x, y) => { let timer; const go = process.env.TOUCH ? page.touchscreen.tap(x, y).catch(() => page.mouse.click(x, y)) : page.mouse.click(x, y); await Promise.race([go, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`THE PAGE DID NOT TAKE A PRESS AT ${Math.round(x)},${Math.round(y)} IN A MINUTE (while: ${doing})`)), 60000); })]).finally(() => clearTimeout(timer)); };
  let doing = 'beginning';
  // (a finger laid on a list, drawn up it and lifted, or the wheel turned with the pointer on it: what a person
  // reading a list does, and what the chronicle holds still for, decision 274)
  const cdp = process.env.TOUCH ? await page.context().newCDPSession(page) : null;
  const stroke = async (x, y, dy) => {
    if (!cdp) { await page.mouse.move(x, y); await page.mouse.wheel(0, dy); return; }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let n = 1; n <= 6; n++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - (dy * n) / 6 }] }); await pause(30); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  // A place to press, asked for until two answers running agree: a sheet rises into place and a list scrolls, and
  // where the page draws a frame a second a place measured once is not where the thing will be when the press comes.
  const stable = async (get) => { let a = await get(); for (let k = 0; k < 8; k++) { if (!a || a.why) return a; await pause(450); const b = await get(); if (b && !b.why && Math.abs(b.x - a.x) < 1.5 && Math.abs(b.y - a.y) < 1.5) return b; a = b; } return a; };
  const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/play-${name}.png`, timeout: 120000 }).catch(() => {}); };
  await page.evaluate(() => { const g = __genesis; try { for (const k of Object.keys(localStorage)) if (k.startsWith('genesis:campaign')) localStorage.removeItem(k); } catch {} g.actions.setMode('play'); });
  await pause(2500);

  await watch();
  const t0 = Date.now(), mins = () => ((Date.now() - t0) / 60000).toFixed(1);
  const S = () => page.evaluate(() => {
    const g = __genesis, s = g.state, c = s.campaign, st = s.stats;
    return { card: s.campaignCard, quiz: !!s.quiz, crisis: s.crisis ? s.crisis.title : '', stuck: !!s.stuck, ch: c ? c.chapter : -1, done: c ? [...(c.tasksDone || [])] : [], aside: c ? [...(c.tasksAside || [])] : [], locked: c ? !!c.locked : false, insight: c ? Math.round(c.insight) : 0, progress: c ? c.progress : 0, note: c ? c.note : '', year: st ? Math.round(st.simYear) : 0, stage: st ? st.stage : '', skip: st ? st.skipTo ?? null : null, history: st ? !!st.history : false, towns: st ? st.settlements : 0, nations: s.nations.length, species: s.species.size, speed: s.speedIndex, chapters: g.bank.CHAPTERS.map((x) => x.id) };
  });
  // One card of the mission answered as a player in no hurry would: the cheapest answer to a crisis, the right one
  // to a question, no to an offer.
  const answer = () => page.evaluate(() => {
    const g = __genesis, s = g.state, a = g.actions, c = s.campaign;
    if (s.campaignCard === 'brief') { a.campaignBegin(); return 'brief'; }
    if (s.campaignCard === 'done') { a.campaignNext(); return 'done'; }
    if (s.campaignCard === 'end' || s.campaignCard === 'fail') return s.campaignCard;
    if (s.quiz) { if (s.quiz.picked < 0) { a.campaignAnswer(s.quiz.q.answer); return 'quiz'; } a.campaignDismiss(); return 'closed'; }
    if (s.stuck) { a.campaignDismiss(); return 'offer'; }
    if (s.crisis) { const o = s.crisis.options.map((x, i) => [x.cost, i]).filter(([cost]) => cost <= (c ? c.insight : 0)).sort((x, y) => x[0] - y[0])[0]; a.campaignChoose(o ? o[1] : s.crisis.options.length - 1); return 'crisis'; }
    return '';
  });
  // (a mass extinction stops the world with a notice over the whole screen: its first button, "let it happen", is pressed)
  const alertUp = async () => { if (!(await page.evaluate(() => !!__genesis.state.catastrophe))) return false; const b = await stable(() => page.evaluate(() => { const el = document.querySelector('[class*="doomBox"] button'); if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; })); if (b) await tap(b.x, b.y); else await page.keyboard.press('Enter'); await pause(600); alerts++; return true; };
  // (a ship from another world asks what the people should do, on a card of its own: its last choice, to keep still, is pressed)
  const visitUp = async () => { if (!(await page.evaluate(() => !!__genesis.state.visit))) return false; const b = await stable(() => page.evaluate(() => { const bs = [...document.querySelectorAll('[role="dialog"] button')].filter((x) => /link/.test(String(x.className))); const el = bs[bs.length - 1]; if (!el) return null; const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; })); if (b) await tap(b.x, b.y); await pause(500); if (await page.evaluate(() => !!__genesis.state.visit)) await page.evaluate(() => __genesis.actions.answerVisit('')); visits++; return true; };
  let alerts = 0, visits = 0;
  // (what was answered is kept, and said when one settling takes many answers: a card that comes back as often as
  // it is answered holds the game, and is a thing to report)
  const answered = [];
  // (and counted by chapter, said at the end: how often the play was stopped to answer something is the mission's pace)
  const tally = {}; let chNow = 0;
  // (the cheapest answer to a crisis is most often "look closer", and the game's reply to it is a panel: "Why did
  // this happen?", the plagues, the great wars, the market or the chronicle, which on a phone lies on the whole
  // bottom row. A player reads it and, when it lies on the thing wanted next, puts it away by its cross; so does
  // the play, by a real press. Left open, "Why did this happen?" covered "More" at the start of chapter 7 for ten
  // minutes, and a panel with a link "why" the Experiments for four. A list that was open when the crisis came
  // lies on the panel in its turn, cross and all, and then there is nothing to put away: the list's line is pressed.)
  let putAway = 0; const putAwayWhat = {};
  const closeCover = async (sel, nth) => {
    const find = () => page.evaluate(({ sel, nth }) => {
      const el = document.querySelectorAll(sel)[nth]; if (!el) return { why: 'the thing is gone' };
      const b = el.getBoundingClientRect(), t = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
      let pan = t ? t.closest('[class*="panel"]') : null;
      // (the panel that has the cross: a part of a panel may carry the word in its own class)
      while (pan && !pan.querySelector('button[aria-label="Close"]') && pan.parentElement && pan.parentElement.closest('[class*="panel"]')) pan = pan.parentElement.closest('[class*="panel"]');
      if (!pan) return { why: 'no panel lies on it' };
      const name = ((pan.querySelector('h2') || {}).textContent || '?').trim().slice(0, 40);
      const cross = pan.querySelector('button[aria-label="Close"]'); if (!cross) return { name, why: 'the panel has no cross' };
      const r = cross.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, top = document.elementFromPoint(x, y);
      return top && (top === cross || cross.contains(top)) ? { name, x, y } : { name, why: `its cross at ${Math.round(x)},${Math.round(y)} is under ${top ? top.tagName.toLowerCase() + ' "' + (top.textContent || '').trim().slice(0, 30) + '"' : 'nothing'}` };
    }, { sel, nth });
    const b = await stable(find);
    // (a card of the mission that was answered a moment ago may still be drawn, where the page draws a frame a
    // second: it has no cross and needs none, and the thing is looked for again after a moment)
    if (b && b.why === 'the panel has no cross') { await pause(1500); return true; }
    if (!b || b.why) { if (b && b.name) console.log(`${mins().padStart(5)} min     THE PANEL "${b.name}" LAY ON ${sel} AND COULD NOT BE PUT AWAY: ${b.why}`); return false; }
    await tap(b.x, b.y);
    for (let k = 0; k < 10; k++) { await pause(500); // (put away means that this panel is gone: another may lie under it, the reply to the crisis before, and is
      // put away in its turn by the next look)
      const now = await page.evaluate((name) => ![...document.querySelectorAll('[class*="panel"] h2')].some((h) => (h.textContent || '').trim().slice(0, 40) === name && h.getBoundingClientRect().width > 2), b.name); if (now) { putAway++; putAwayWhat[b.name] = (putAwayWhat[b.name] || 0) + 1; return true; } }
    console.log(`${mins().padStart(5)} min     THE PANEL "${b.name}" LAY ON ${sel}: ITS CROSS WAS PRESSED AND IT STAYED`);
    return false;
  };
  const settle = async () => {
    const mine = [];
    for (let k = 0, quiet = 0; k < 24 && quiet < 2; k++) {
      const r = (await alertUp()) ? 'alert' : (await visitUp()) ? 'ship' : await answer();
      if (r === 'end' || r === 'fail') return r;
      if (r) { mine.push(r); answered.push(r); const t = (tally[chNow] = tally[chNow] || {}); t[r] = (t[r] || 0) + 1; }
      quiet = r ? 0 : quiet + 1; await pause(350);
    }
    if (mine.length >= 8) console.log(`${mins().padStart(5)} min     (${mine.length} cards answered one after another: ${mine.join(', ')}; now ${JSON.stringify(await page.evaluate(() => { const s = __genesis.state; return { card: s.campaignCard, quiz: !!s.quiz, crisis: s.crisis ? s.crisis.title : '', offer: !!s.stuck, alert: !!s.catastrophe, ship: s.visit ? s.visit.title : '' }; }))})`);
    return '';
  };
  const tidy = () => page.evaluate(() => __genesis.update({ panel: 'none', figure: null, whyEvent: -1, selectedSpecies: -1, creature: null, skyThing: '', tool: '', predict: null, pointAt: null }));
  // Where a thing is, if it is on the screen and on top (after bringing it into the window of whatever it scrolls in).
  // (a thing is measured a moment after it is scrolled to: measured at once, while its panel was still moving, a
  // press meant for "Wildfire" in the Lab landed on "Mass extinction" four tiles on)
  const whereNow = (sel, nth = 0) => stable(() => page.evaluate(async ({ sel, nth }) => {
    const el = document.querySelectorAll(sel)[nth]; if (!el) return { why: 'not on the page' };
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await new Promise((r) => setTimeout(r, 350));
    const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2;
    if (b.width < 2 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return { why: `off the screen (${Math.round(b.left)},${Math.round(b.top)})` };
    const t = document.elementFromPoint(x, y);
    if (!t || !(t === el || el.contains(t) || t.contains(el))) { const cls = (x) => String(x.className && x.className.baseVal !== undefined ? x.className.baseVal : x.className).split(' ')[0].replace(/^_/, '').split('_')[0]; let box = t; for (let k = 0; box && k < 6 && !/panel|card|sheet|menu|hud|feed|notice|tour/i.test(cls(box)); k++) box = box.parentElement; const pan = t ? t.closest('[class*="panel"]') : null; return { inPanel: !!pan && !pan.contains(el), why: `under ${t ? `${t.tagName.toLowerCase()}.${cls(t)}${box && box !== t ? ` (in ${box.tagName.toLowerCase()}.${cls(box)})` : ''} "${(t.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"` : 'nothing'}` }; }
    return { x, y, off: !!el.disabled, open: el.getAttribute('aria-expanded') };
  }, { sel, nth }));
  // (a card of the mission that comes up while a thing is being found lies on it: the card is answered, as a player
  // would answer it, and the thing is looked for again. In the first towns' chapter a card came every 47 seconds.)
  const cardUp = () => page.evaluate(() => { const s = __genesis.state; return !!(s.campaignCard || s.quiz || s.crisis || s.stuck || s.visit || s.catastrophe); });
  const where = async (sel, nth = 0) => { let w = await whereNow(sel, nth); for (let k = 0; k < 6 && w.why && w.why !== 'not on the page'; k++) { if (await cardUp()) await settle(); else if (w.inPanel && k < 5) { if (!(await closeCover(sel, nth))) break; } else break; w = await whereNow(sel, nth); } return w; };
  const press = async (sel, nth = 0) => { const w = await where(sel, nth); if (w.why) return `${sel} is ${w.why}`; if (w.off) return `${sel} cannot be pressed`; await tap(w.x, w.y); await pause(600); return ''; };
  // A point of the planet that nothing lies on and that `test` (a method of the scene) answers for.
  // (of all such points the one with the most free planet round it: a finger goes to the middle of what it can
  // see of the planet, not to a margin twelve points wide beside a card)
  const planetPoint = (test) => page.evaluate((test) => {
    const g = __genesis, W = innerWidth, H = innerHeight, hits = [];
    for (let y = 70; y < H - 60; y += 9) for (let x = 12; x < W - 12; x += 9) {
      const t = document.elementFromPoint(x, y);
      if (!t || t.tagName !== 'CANVAS') continue;
      let hit = null; try { hit = g.scene[test](x, y); } catch { hit = null; }
      if (hit) hits.push({ x, y });
    }
    if (!hits.length) return null;
    let best = hits[0], most = -1;
    for (const a of hits) { let n = 0; for (const b of hits) if (Math.abs(a.x - b.x) <= 45 && Math.abs(a.y - b.y) <= 45) n++; if (n > most) { most = n; best = a; } }
    return { x: best.x, y: best.y, free: hits.length, round: most };
  }, test);
  const menuLine = async (tabSel, okFn) => {
    // the lines of a list pressed in turn until one does what is wanted
    const tried = [];
    // (the list is waited for after the press that opens it: where the page draws a frame a second it is not there
    // half a second later, and a list not yet open read as a list with no more lines; a card that comes up in
    // between closes it, and it is opened again)
    const listed = () => page.evaluate(() => document.querySelectorAll('[role="menu"] [role="menuitem"]').length);
    for (let k = 0, again = 0; k < 10; k++) {
      const w = await where(tabSel); if (w.why) return `${tabSel} is ${w.why}`;
      if (w.open !== 'true') { await tap(w.x, w.y); for (let i = 0; i < 12 && !(await listed()); i++) await pause(400); }
      if (!(await listed()) && again < 4) { again++; k--; await settle(); continue; }
      const line = await where('[role="menu"] [role="menuitem"]', k);
      if (line.why === 'not on the page') break;
      const text = await page.evaluate((k) => { const el = document.querySelectorAll('[role="menu"] [role="menuitem"]')[k]; return el && el.firstChild ? el.firstChild.textContent : '?'; }, k);
      tried.push(text + (line.off ? ' (off)' : ''));
      if (line.why || line.off) continue;
      // (what the press does is waited for, four seconds at most: late in a world of a thousand towns the page
      // took longer than the 0.7 seconds this allowed, the panel was shut by the check as it opened, and every
      // line of "More" was "pressed" without one of them counting)
      await tap(line.x, line.y);
      let did = false;
      for (let i = 0; i < 10 && !did; i++) { await pause(400); did = await page.evaluate(okFn); if (!did && i >= 1 && await page.evaluate(() => __genesis.state.panel !== 'none' || !document.querySelector('[role="menu"]'))) { await pause(400); did = await page.evaluate(okFn); break; } }
      if (did) return '';
      if (process.env.DEBUG) console.log(`${mins().padStart(5)} min         the line "${text}" was pressed: panel "${await page.evaluate(() => __genesis.state.panel)}", list ${await listed() ? 'still open' : 'closed'}`);
      await page.evaluate(() => __genesis.update({ panel: 'none' })); await pause(200);
    }
    return `no line of the list does it (${tried.join(', ') || 'the list did not open'})`;
  };

  // What a task waits for, found by asking its own test.
  const kindOf = (ch, id) => page.evaluate(({ ch, id }) => {
    const g = __genesis, t = g.bank.FIELDWORK[ch].find((x) => x.id === id);
    const none = { panel: 'none', figure: '', whyType: '', tried: [], species: false, creature: false, sky: '', overlay: 'none' };
    const tools = g.bank.TOOL_GROUPS.flatMap(([grp, , list]) => list.map(([tid, name]) => ({ id: tid, name, group: grp, cost: g.bank.NUDGE_COST[tid] || 0 })));
    const free = tools.filter((x) => t.check({ ...none, tried: [{ tool: x.id, predicted: false }] })), pred = tools.filter((x) => t.check({ ...none, tried: [{ tool: x.id, predicted: true }] }));
    return {
      point: t.point, fig: (/data-fig="([a-z]+)"/.exec(t.point) || [])[1] || '',
      panels: ['ages', 'chronicle', 'tree', 'help', 'tools', 'settings', 'guide', 'peoples', 'graphs', 'map', 'section', 'nation', 'notebook', 'goals', 'archive', 'system', 'ground'].filter((p) => t.check({ ...none, panel: p })),
      why: t.check({ ...none, whyType: 'no such kind' }) ? ['*'] : [...new Set(Object.values(g.state.events).filter(Boolean).map((e) => e.type))].filter((ty) => t.check({ ...none, whyType: ty })),
      whyAsks: !t.check(none) && ['extinction', 'speciation', 'war', 'mass-extinction', 'civil-war', 'world-war', 'x'].some((ty) => t.check({ ...none, whyType: ty })),
      tools: (free.length ? free : pred).sort((a, b) => a.cost - b.cost), predict: !free.length && pred.length > 0,
      creature: t.check({ ...none, creature: true }), species: t.check({ ...none, species: true }), sky: t.check({ ...none, sky: 'x' }),
    };
  }, { ch, id });

  // One try at a task. '' when everything asked for could be pressed; else what stood in the way.
  // tasks done by another way than the one their own line names (said at the end)
  const byAnotherWay = [];
  let pagedBack = 0;
  // a species in the tree of life, pressed: its card comes up
  const pressSpecies = async () => {
    const p = await press('[data-rail="tree"]'); if (p) return p;
    const at = await stable(() => page.evaluate(async () => { const el = [...document.querySelectorAll('svg[class*="tree"] g text')].find((x) => !/†/.test(x.textContent || '')) || document.querySelector('svg[class*="tree"] g text'); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center' }); await new Promise((r) => setTimeout(r, 450)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t) || t.closest('g') === el.closest('g')) ? { x, y } : { why: `under ${t ? t.tagName : 'nothing'}` }; }));
    if (!at) return 'the tree of life has no species to press';
    if (at.why) return `the species in the tree is ${at.why}`;
    await tap(at.x, at.y); await pause(900);
    return (await page.evaluate(() => __genesis.state.selectedSpecies >= 0)) ? '' : 'a press on a species in the tree opened no card';
  };
  const attempt = async (ch, t) => {
    const k = await kindOf(ch, t.id);
    doing = `"${t.title}"`;
    if (process.env.DEBUG) console.log(`${mins().padStart(5)} min       trying "${t.title}": ${JSON.stringify({ fig: k.fig, panels: k.panels, why: k.why.slice(0, 4), tools: k.tools.map((x) => x.id).slice(0, 4), creature: k.creature, species: k.species, sky: k.sky })}`);
    await tidy(); await pause(300);
    // "Show me", where the mission's card offers it (it rings the place and brings a figure into view)
    const show = await where('[class*="fieldShow"]');
    if (!show.why) { await tap(show.x, show.y); await pause(700); }
    if (k.fig) return (await press(k.point)) || '';
    if (k.panels.includes('nation')) {
      // "click a country name on the map or the planet": out to space, and a name that is showing is tapped
      await tidy(); await page.evaluate(() => __genesis.actions.goTo('space')); await pause(5000);
      // (a player sees the countries' colours on the planet and turns it until one faces them: the play turns the
      // planet towards the capital of a country, the most peopled first, a drag at a time, and taps the first name
      // that comes up. NATION=small: towards the least peopled of them, and only its name will do.)
      const small = process.env.NATION === 'small';
      const want = await page.evaluate((small) => { const ns = [...__genesis.state.nations].sort((a, b) => b.pop - a.pop).slice(0, 72); const n = small ? ns[ns.length - 1] : ns[0]; return n ? { name: n.name, capital: n.capital } : null; }, small);
      let seen = '';
      for (let turn = 0; turn < 16; turn++) {
        const at = await page.evaluate((only) => { for (const el of document.querySelectorAll('[data-capital]')) { if (only !== null && Number(el.dataset.capital) !== only) continue; if (!(Number(el.style.opacity) > 0.35)) continue; const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2; const t = document.elementFromPoint(x, y); if (t && t.tagName === 'CANVAS') return { x, y, name: el.dataset.name }; } return null; }, small && want ? want.capital : null);
        if (at) {
          await tap(at.x, at.y); await pause(900);
          // (what the press on the name did, said where it did not open the country: a thing in the sky that
          // lies behind the name took the press before the name did, until decision 284)
          const did = await page.evaluate(() => { const s = __genesis.state; return { panel: s.panel, sky: s.skyThing || '', animal: !!s.creature }; });
          if (did.panel !== 'nation') console.log(`${mins().padStart(5)} min         the name "${at.name}" was pressed at ${Math.round(at.x)},${Math.round(at.y)} and no country opened: panel "${did.panel}"${did.sky ? `, the card of "${did.sky}" in the sky came up instead` : ''}${did.animal ? ', the card of an animal came up instead' : ''}`);
          return '';
        }
        // where the wanted capital is on the screen, and a drag that brings it towards the middle of the planet
        const to = await page.evaluate((cap) => { const g = __genesis, n = g.state.nations.find((x) => x.capital === cap); if (!n) return null; const [x, y, vis] = g.actions.project(n.dir[0], n.dir[1], n.dir[2]); const [dx, dy, r] = g.actions.disc(); const els = [...document.querySelectorAll('[data-capital]')]; return { x, y, vis, dx, dy, r, labels: els.length, showing: els.filter((el) => Number(el.style.opacity) > 0.05).length }; }, want ? want.capital : -1);
        if (!to) break;
        seen = `the planet's disc is ${Math.round(to.r * 2)} points across, ${to.labels} names are on the page and ${to.showing} showing; the capital of ${want.name} ${to.vis > 0 ? `is ${Math.round(Math.hypot(to.x - to.dx, to.y - to.dy))} points from the middle` : 'is on the far side'}`;
        // (the finger goes down on a free point of the planet's disc, the nearest to its middle: on a phone the
        // mission's card and the notes of the day lie over part of it)
        const free = await page.evaluate(({ dx, dy, r }) => {
          const name = (t) => (t ? `${t.tagName.toLowerCase()}.${String(t.className && t.className.baseVal !== undefined ? t.className.baseVal : t.className).split(' ')[0].replace(/^_/, '').split('_')[0]}` : 'nothing');
          let best = null, over = name(document.elementFromPoint(dx, dy));
          for (let ry = -0.7; ry <= 0.71; ry += 0.14) for (let rx = -0.7; rx <= 0.71; rx += 0.14) {
            const x = dx + rx * r, y = dy + ry * r; if (Math.hypot(rx, ry) > 0.75 || x < 8 || y < 8 || x > innerWidth - 8 || y > innerHeight - 8) continue;
            const t = document.elementFromPoint(x, y); if (!t || t.tagName !== 'CANVAS') continue;
            const d = Math.hypot(rx, ry); if (!best || d < best.d) best = { x, y, d };
          }
          return { best, over };
        }, to);
        if (!free.best) return `the planet cannot be turned: no point of its disc is free (${free.over} lies on its middle)`;
        const cx = free.best.x, cy = free.best.y;
        let mx = to.vis > 0 ? to.dx - to.x : 150, my = to.vis > 0 ? to.dy - to.y : 0;
        const len = Math.hypot(mx, my); if (len < 6) { await pause(2500); continue; } if (len > 150) { mx *= 150 / len; my *= 150 / len; }
        if (process.env.TOUCH) { const cdp = await page.context().newCDPSession(page); const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(cx, cy) }); for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(cx + mx * i / 6, cy + my * i / 6) }); await pause(60); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach().catch(() => {}); }
        else { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + mx, cy + my, { steps: 6 }); await page.mouse.up(); }
        await pause(2500);
      }
      return `no country's name shows on the planet that could be tapped, after turning it sixteen times towards ${want ? want.name : 'a country'} (${await page.evaluate(() => __genesis.state.nations.length)} nations; ${seen})`;
    }
    if (k.panels.length) {
      const w = await where(k.point); if (w.why) return `${k.point} is ${w.why}`;
      // (a list that was left open is not pressed shut; and where the page draws a frame a second the list is not
      // open the moment the press is taken: "a press on More opened nothing" was the check asking too soon)
      if (w.open !== 'true') await tap(w.x, w.y);
      let after = { panel: 'none', open: null };
      for (let k2 = 0; k2 < 10; k2++) {
        await pause(600);
        after = await page.evaluate((sel) => ({ panel: __genesis.state.panel, open: (document.querySelector(sel) || { getAttribute: () => null }).getAttribute('aria-expanded') }), k.point);
        if (k.panels.includes(after.panel) || after.open === 'true') break;
      }
      if (k.panels.includes(after.panel)) return '';
      if (after.open === 'true') return menuLine(k.point, `(() => ${JSON.stringify(k.panels)}.includes(__genesis.state.panel))()`);
      return `a press on ${k.point} opened "${after.panel}", and the task waits for ${k.panels.join(' or ')}`;
    }
    if (k.whyAsks) {
      if (!k.why.length) return `nothing of the kind it asks for has happened yet (the world has ${await page.evaluate(() => [...new Set(Object.values(__genesis.state.events).filter(Boolean).map((e) => e.type))].length)} kinds of event)`;
      const p = await press('[data-rail="chronicle"]'); if (p) return p;
      // the entry of the kind asked for, where the chronicle lists it: under "Everything" (the last 160), else under "Great events"
      for (const great of [false, true]) {
        if (great) { const b = await stable(() => page.evaluate(() => { const el = [...document.querySelectorAll('[class*="chronicleFilter"] button')].find((x) => /great/i.test(x.textContent || '')); if (!el) return null; const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; })); if (!b) break; await tap(b.x, b.y); await pause(600); }
        // (the rows say their kind; where the list holds none of the kind, its foot has "More", which takes the list
        // further back: pressed up to eight times, as a player looking for a war would press it)
        const lst = await page.evaluate(() => { const r0 = document.querySelector('[class*="logRow"]'), el = r0 ? r0.parentElement : null; if (!el) return null; const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: r.top + Math.min(200, r.height / 2) }; });
        if (lst && !(await cardUp())) { await stroke(lst.x, lst.y, 24); await pause(300); }
        // (the row is followed by its own entry, as a reader's eye follows it, not by its place in the list)
        const find = async () => { const id = await page.evaluate((kinds) => { const el = [...document.querySelectorAll('[class*="logRow"]')].find((x) => kinds[0] === '*' || kinds.includes(x.getAttribute('data-kind') || '')); return el ? el.getAttribute('data-id') : null; }, k.why); return id === null ? -1 : Number(id); };
        let row = await find();
        for (let further = 0; row < 0 && further < 8; further++) {
          const m = await stable(() => page.evaluate(async () => { const el = document.querySelector('[data-more="chronicle"]'); if (!el) return null; el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 450)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)) ? { x, y } : null; }));
          if (!m) break;
          await tap(m.x, m.y); await pause(900); pagedBack++;
          row = await find();
        }
        if (row < 0) continue;
        const w = await where(`[class*="logRow"][data-id="${row}"]`); if (w.why) return `the entry (number ${row} of the record) is ${w.why}`;
        const under = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y), r = el ? el.closest('[data-id]') : null; return r ? `${r.getAttribute('data-id')} (${r.getAttribute('data-kind') || ''})` : ''; }, w);
        if (!under.startsWith(`${row} `)) return `THE CHRONICLE MOVED UNDER THE FINGER: the entry ${row} was looked at, and "${under || 'no entry'}" lay there when the finger came down`;
        await tap(w.x, w.y); await pause(800);
        const got = await page.evaluate(() => { const s = __genesis.state; return s.whyEvent >= 0 && s.events[s.whyEvent] ? s.events[s.whyEvent].type : ''; });
        if (k.why[0] === '*' ? got : k.why.includes(got)) return '';
        return `a press on the entry ${row} of the chronicle traced "${got || 'nothing'}" and not ${k.why.join(' or ')}`;
      }
      // (a world far into its history: the chronicle is full of the peoples' doings, and a new species or a dying is
      // in neither list. The same causes can be reached from the species itself: its card asks "why did it appear?",
      // and the field guide's memorial opens the causes of each dying. The play says which way it went.)
      const traced = async () => page.evaluate(() => { const s = __genesis.state; return s.whyEvent >= 0 && s.events[s.whyEvent] ? s.events[s.whyEvent].type : ''; });
      const none = `the chronicle lists none of ${k.why.join(', ')} (neither among the last 160 entries nor among the great events)`;
      await page.evaluate(() => __genesis.update({ panel: 'none', whyEvent: -1 })); await pause(300);
      if (k.why.includes('speciation')) {
        const sp = await pressSpecies();
        if (!sp) {
          const link = await stable(() => page.evaluate(async () => { const el = [...document.querySelectorAll('button')].find((x) => /why did it appear/i.test(x.textContent || '')); if (!el) return null; el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 450)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)) ? { x, y } : { why: 'under something' }; }));
          if (link && !link.why) { await tap(link.x, link.y); await pause(800); if (k.why.includes(await traced())) { byAnotherWay.push(`"${t.title}": by the species' own card ("why did it appear?"); ${none}`); return ''; } }
        }
        await page.evaluate(() => __genesis.update({ panel: 'none', whyEvent: -1 })); await pause(300);
      }
      if (k.why.includes('extinction')) {
        const m = await menuLine('[data-rail="more"]', () => __genesis.state.panel === 'guide');
        if (!m) {
          const gone = await stable(() => page.evaluate(async () => { const el = [...document.querySelectorAll('button[class*="entry"]')].find((x) => /†/.test(x.textContent || '')); if (!el) return null; el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 450)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)) ? { x, y } : { why: 'under something' }; }));
          if (gone && !gone.why) { await tap(gone.x, gone.y); await pause(800); if (k.why.includes(await traced())) { byAnotherWay.push(`"${t.title}": by the field guide's memorial; ${none}`); return ''; } }
        }
      }
      return none;
    }
    if (k.tools.length) {
      const p = await press('[data-rail="tools"]'); if (p) return p;
      const said = [];
      for (const tool of k.tools) {
        const tile = await stable(() => page.evaluate(async (name) => { const el = [...document.querySelectorAll('button[class*="labTile"]')].find((x) => ((x.querySelector('b') || {}).textContent || '') === name); if (!el) return { why: 'not in the Lab' }; if (el.disabled) return { why: 'locked or too dear' }; el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 450)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)) ? { x, y } : { why: 'under something' }; }, tool.name));
        if (tile.why) { said.push(`${tool.name} (${tool.cost}): ${tile.why}`); continue; }
        await tap(tile.x, tile.y); await pause(700);
        const chosen = await page.evaluate(() => __genesis.state.tool);
        if (chosen !== tool.id) { await page.evaluate(() => __genesis.update({ tool: '', predict: null })); return `a press on the tile "${tool.name}" chose "${chosen || 'nothing'}"`; }
        if (k.predict) {
          const radio = await stable(() => page.evaluate(async () => { const el = document.querySelector('[class*="predict"] [role="radio"]'); if (!el) return null; el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 450)); const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)) ? { x, y } : { why: 'under something' }; }));
          if (!radio) { said.push(`${tool.name}: it asks no question to predict`); await page.evaluate(() => __genesis.update({ tool: '', predict: null })); continue; }
          if (radio.why) return `the answers to "what will happen" are ${radio.why}`;
          await tap(radio.x, radio.y); await pause(500);
        }
        const at = await planetPoint('pick');
        if (!at) return `with the Lab open no part of the planet is left to tap`;
        // (an experiment made by this press, not one of the same kind made chapters ago: the page keeps the last four)
        const had = await page.evaluate(() => __genesis.state.trials.map((x) => x.key));
        const under = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); if (!el || el.tagName === 'CANVAS') return ''; let box = el; const cls = (n) => String(n.className && n.className.baseVal !== undefined ? n.className.baseVal : n.className).split(' ')[0].replace(/^_/, '').split('_')[0]; for (let k = 0; box && k < 6 && !/panel|card|sheet|menu|hud|feed|notice|tour/i.test(cls(box)); k++) box = box.parentElement; return `${cls(box || el)} "${(el.textContent || '').trim().slice(0, 30)}"`; }, at);
        await tap(at.x, at.y);
        let used = false;
        for (let n = 0; n < 6 && !used; n++) { await pause(600); used = await page.evaluate(({ id, had }) => __genesis.state.trials.some((x) => x.tool === id && !had.includes(x.key)), { id: tool.id, had }); }
        return used ? '' : `a tap on the planet at ${Math.round(at.x)},${Math.round(at.y)} (${at.free} free points of it on the screen, ${at.round} of them round this one) with "${tool.name}" chosen made no experiment${under ? `: THE TAP FELL ON ${under}` : ''} (Insight ${(await S()).insight}, it costs ${tool.cost})`;
      }
      return `no experiment it accepts can be chosen: ${said.join('; ')}; Insight ${(await S()).insight}`;
    }
    if (k.creature) {
      const st = await S();
      if (st.stage !== 'animals') return `there are no animals yet (the world is at "${st.stage}")`;
      const m = await menuLine('[data-rail="go to"]', `(() => true)()`);
      // (the first line that can be pressed is the herd where there is no town; with towns it is the city: the herd is asked for by name)
      await page.evaluate(() => __genesis.actions.goTo('herd')); await pause(9000);
      for (let k2 = 0; k2 < 5; k2++) { const at = await planetPoint('pickCreature'); if (at) { await tap(at.x, at.y); await pause(900); if (await page.evaluate(() => !!__genesis.state.creature)) return ''; } await pause(2500); }
      return `no animal could be found under any point of the screen after "Go to: a herd of animals"${m ? ` (${m})` : ''}`;
    }
    if (k.species) return pressSpecies();
    if (k.sky) {
      await page.evaluate(() => __genesis.actions.goTo('space')); await pause(6000);
      for (let turn = 0; turn < 8; turn++) {
        // (a card that came up is seen at once, as a player sees it: the try loop answers it and begins again)
        if (await page.evaluate(() => { const s = __genesis.state; return !!(s.campaignCard || s.quiz || s.crisis || s.stuck || s.catastrophe || s.visit); })) return 'a card came up before anything in the sky was tapped';
        const at = await planetPoint('pickSky');
        if (process.env.DEBUG) console.log(`${mins().padStart(5)} min         the sky, turn ${turn + 1}: ${at ? `${at.free} points of the screen are on something, ${at.round} of them round ${at.x},${at.y}` : 'no point of the free screen is on anything'}; in the sky: ${await page.evaluate(() => __genesis.actions.skyThings().join(', '))}`);
        if (at) { await tap(at.x, at.y); await pause(900); if (await page.evaluate(() => !!__genesis.state.skyThing)) return ''; }
        await page.mouse.move(size[0] / 2, size[1] / 2); await page.mouse.down(); await page.mouse.move(size[0] / 2 - 140, size[1] / 2 + (turn % 2 ? 40 : -40), { steps: 6 }); await page.mouse.up(); await pause(2500);
      }
      return `nothing in the sky could be found to tap (the sky has ${await page.evaluate(() => __genesis.actions.skyThings().join(', '))})`;
    }
    return 'this play does not know how the task is done';
  };

  let lastCh = -1, verdict = '', tasksDone = 0, waited = 0, skipAt = 0; const stoodAside = new Set();
  // (how the page keeps up, at each chapter's beginning: how many times in four seconds its own thread came round
  // to a timer of no length, the longest wait between two, and what it holds: an hour's play was seen to take
  // three to six times as long over a task as a page opened at the same age, 2026-12-06)
  const pace = async () => { const p = await page.evaluate(() => new Promise((res) => { let worst = 0, last = performance.now(), n = 0; const end = last + 4000; const tick = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; n++; if (now < end) setTimeout(tick, 0); else { const s = __genesis.state; res({ worst: Math.round(worst), n, events: s.events.length, nodes: document.getElementsByTagName('*').length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1 }); } }; setTimeout(tick, 0); })); return `the page: ${p.n} turns in 4 s, ${p.worst} ms the longest; ${p.events.toLocaleString('en')} events, ${p.nodes} elements${p.heap >= 0 ? `, ${p.heap} MB` : ''}`; };
  for (;;) {
    if (Date.now() - t0 > LIMIT) { verdict = `THE TIME ALLOWED RAN OUT (${mins()} minutes)`; break; }
    const end = await settle();
    let s = await S();
    if (end === 'fail') { verdict = `THE MISSION FAILED in chapter ${s.ch + 1} (year ${s.year}): the world died`; await shot('failed'); break; }
    if (end === 'end' || s.ch >= s.chapters.length) { verdict = 'THE MISSION WAS PLAYED TO ITS END'; await shot('end'); break; }
    if (s.ch !== lastCh) { lastCh = s.ch; chNow = s.ch; skipAt = 0; console.log(`${mins().padStart(5)} min  chapter ${s.ch + 1} "${s.chapters[s.ch]}" begins: year ${s.year.toLocaleString('en')}, the world at "${s.stage}", ${s.species} species, ${s.towns} towns, ${s.nations} nations, Insight ${s.insight}; ${await pace()}`); await shot(`ch${s.ch + 1}`); }
    const chId = s.chapters[s.ch];
    // (a task whose subject is not in the world stands aside, decision 275: the game does not ask for it, and
    // neither does this play; said once for each)
    const all = await page.evaluate(({ chId, done }) => __genesis.bank.FIELDWORK[chId].filter((t) => !done.includes(t.id)).map((t) => ({ id: t.id, title: t.title, how: t.how })), { chId, done: s.done });
    for (const t of all) if (s.aside.includes(t.id) && !stoodAside.has(t.id)) { stoodAside.add(t.id); console.log(`${mins().padStart(5)} min     "${t.title}" stands aside: what it asks for is not in the world (${s.stage}, ${await page.evaluate(() => { const st = __genesis.state.stats || {}; return `${st.settlements || 0} towns, ${__genesis.state.nations.length} countries`; })})`); }
    const left = all.filter((t) => !s.aside.includes(t.id));
    if (left.length) {
      const t = left[0], began = Date.now(); let why = '', tries = 0, firstWhy = '', interrupted = 0;
      for (;;) {
        tries++;
        if (await settle()) break;
        why = await attempt(chId, t);
        let ticked = false;
        for (let k = 0; k < 8 && !ticked; k++) { await pause(600); ticked = (await S()).done.includes(t.id); }
        if (ticked) { why = ''; break; }
        // (a question, a crisis or an alert that came up in the middle of it is the game's right, and not the
        // task's fault: it is answered and the task is tried again at once)
        const mid = await S();
        if (mid.aside.includes(t.id)) { why = 'ASIDE'; break; }
        if ((mid.card || mid.quiz || mid.crisis || mid.stuck || await page.evaluate(() => !!__genesis.state.catastrophe || !!__genesis.state.visit)) && interrupted < 14) { interrupted++; tries--; continue; }
        if (!why) why = 'everything it asks for was pressed, and the task was not ticked';
        if (!firstWhy) { firstWhy = why; await shot(`cannot-${t.id}`); }
        if (Date.now() - began > WAIT || Date.now() - t0 > LIMIT) break;
        // as a player would wait: time runs at the pace allowed, and the task is tried again
        await tidy(); await page.evaluate(() => { const g = __genesis; if (g.state.speedIndex < 3) g.setSpeed(6); });
        for (let k = 0; k < 5; k++) { await pause(4000); if (await settle()) break; }
      }
      const s2 = await S();
      if (why === 'ASIDE') { console.log(`${mins().padStart(5)} min     "${t.title}": what it asks for left the world while it was tried (${tries} tries); it stands aside`); await tidy(); continue; }
      // (after an animal has been followed the camera stays on the ground beside it. At a laptop's size the
      // software renderer here takes five seconds for a frame of the ground, 2026-12-06, and every press after it
      // some minutes, and two to five seconds at a phone held on its side: the play goes back out to space, as a
      // player may by the "Go to" list. On an upright phone it stays.)
      if (!why && size[0] > 720 && await page.evaluate(() => !!__genesis.state.creature || __genesis.scene.cam.dist < 0.2).catch(() => false)) { await tidy(); await page.evaluate(() => __genesis.actions.goTo('space')); await pause(6000); }
      if (!why) { tasksDone++; console.log(`${mins().padStart(5)} min     "${t.title}": done${interrupted > 2 ? ` (begun again ${interrupted} times for a card that came up)` : ''}${tries > 1 ? ` at try ${tries}, after ${((Date.now() - began) / 60000).toFixed(1)} minutes and ${(s2.year - s.year).toLocaleString('en')} years of waiting. AT FIRST: ${firstWhy}` : ''}`); if (tries > 1) waited++; }
      else { console.log(`${mins().padStart(5)} min     "${t.title}" CANNOT BE DONE (${tries} tries over ${((Date.now() - began) / 60000).toFixed(1)} minutes, ${(s2.year - s.year).toLocaleString('en')} years): ${why}\n               its line says: ${t.how}`); verdict = `THE MISSION STOPS AT CHAPTER ${s.ch + 1}, "${t.title}"`; await shot(`stops-${t.id}`); break; }
      await tidy();
      continue;
    }
    // the fieldwork is done: on to the objective, by the mission's own "skip ahead" where it is offered
    if (s.skip === null && Date.now() - skipAt > 30000) {
      const sk = await where('[class*="campSkip"]');
      if (!sk.why && !sk.off) { await tap(sk.x, sk.y); skipAt = Date.now(); }
      else await page.evaluate(() => { const g = __genesis; if (g.state.speedIndex !== 6) g.setSpeed(6); });
    }
    await pause(4000);
  }
  const s = await S();
  if (visits) console.log(`   (${visits} ship${visits > 1 ? 's' : ''} from another world asked what to do, and the people kept still)`);
  if (alerts) console.log(`   (${alerts} mass extinction${alerts > 1 ? 's' : ''} stopped the world on the way and were let happen)`);
  { const lines = Object.keys(tally).sort((a, b) => a - b).map((k) => `chapter ${Number(k) + 1}: ${Object.entries(tally[k]).filter(([n]) => n !== 'brief' && n !== 'done' && n !== 'closed').map(([n, v]) => `${v} ${n}`).join(', ')}`).filter((l) => !/: $/.test(l)); if (lines.length) console.log(`   cards answered on the way (beyond the briefings): ${lines.join('; ')}`); }
  if (stoodAside.size) console.log(`   (${stoodAside.size} task${stoodAside.size > 1 ? 's' : ''} stood aside for a time or for good, what they ask for not being in the world: ${[...stoodAside].join(', ')})`);
  for (const w of byAnotherWay) console.log(`   NOT BY THE WAY ITS LINE NAMES: ${w}`);
  if (stalls.length) console.log(`   THE PAGE STOPPED ANSWERING ${stalls.length} TIMES ON THE WAY, FOR ${stalls.join(', ')} SECONDS, and came back by itself`);
  if (putAway) console.log(`   (a panel lay on the thing to press next ${putAway} times, most often the reply to a crisis answered with a closer look, and was put away by its cross: ${Object.entries(putAwayWhat).map(([k, v]) => `"${k}" ${v}`).join(', ')})`);
  if (pagedBack) console.log(`   (the chronicle's "More" was pressed ${pagedBack} times to find an entry of the kind a task asked for)`);
  console.log(`${verdict || 'ENDED'}: ${tasksDone} tasks done by pressing${waited ? `, ${waited} of them only after waiting` : ''}; at the end chapter ${Math.min(s.ch + 1, s.chapters.length)} of ${s.chapters.length}, year ${s.year.toLocaleString('en')}, ${mins()} minutes`);
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) console.log('   console:', errors.slice(0, 4).join(' | '));
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 900)); process.exit(1); });
