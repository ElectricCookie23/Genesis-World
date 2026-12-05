// Every card Game mode can put up, shown in the page and measured, at a small phone, a phone, a phone on its side
// and a laptop: the briefing of each of the chapters, a chapter done, the mission complete and the mission failed,
// every crisis, every field question before and after it is answered, and every offer from the field team. These
// cards stop time and cannot be left except by their own buttons, so one that does not fit holds the game. At each:
// the card is wholly on the screen, nothing in it is cut off at the side, and after scrolling it to its foot (a
// long card scrolls) its last button and its cross are on the screen and on top. Prints the cards that scroll.
// Usage: node campcards.cjs <out dir>      (SIZES=360x640 for some sizes only)
const { open } = require('./h.cjs');
const SIZES = (process.env.SIZES || '360x640,390x844,844x390,1280x720').split(',').map((s) => s.split('x').map(Number));

// Run in the page: puts one card up, with a mission far along behind it (everything the cards can show: four figures
// of Insight, stars, a time, a best, a score).
const put = (c) => {
  const g = __genesis, s = g.state, b = g.bank, base = { campaignCard: '', quiz: null, crisis: null, stuck: null };
  const camp = { ...s.campaign, insight: 1240, earned: 3860, progress: 0.4, lastStars: 2, lastReward: 120, lastHealthy: true, lastStudied: false, lastTime: 4000, lastBest: 3500, stars: b.CHAPTERS.map(() => 3), times: b.CHAPTERS.map(() => 4000), score: 98760, best: 123450, rank: s.campaign.rank || 'Field researcher', requestsDone: 27 };
  if (c.kind === 'brief') g.update({ ...base, campaign: { ...camp, chapter: c.k }, campaignCard: 'brief' });
  else if (c.kind === 'done') g.update({ ...base, campaign: { ...camp, chapter: c.k }, campaignCard: 'done' });
  else if (c.kind === 'end' || c.kind === 'fail') g.update({ ...base, campaign: { ...camp, chapter: b.CHAPTERS.length - 1 }, campaignCard: c.kind });
  else if (c.kind === 'crisis') g.update({ ...base, campaign: camp, crisis: { ...b.CRISES[c.key], key: c.key, eventId: 0 } });
  else if (c.kind === 'quiz') g.update({ ...base, campaign: camp, quiz: { q: b.QUESTIONS[c.k], picked: c.picked < 0 ? -1 : (b.QUESTIONS[c.k].answer + 1) % b.QUESTIONS[c.k].options.length } });
  else if (c.kind === 'stuck') g.update({ ...base, campaign: camp, stuck: { ...b.STUCK_HELP[c.key], price: 45 } });
};
// Run in the page: measures the card that is up, or says null if it is not the card asked for.
const measure = (c) => {
  const card = document.querySelector('[class*="campCard"]'), st = __genesis.state;
  const mine = c.kind === 'brief' || c.kind === 'done' ? st.campaignCard === c.kind && st.campaign.chapter === c.k : c.kind === 'end' || c.kind === 'fail' ? st.campaignCard === c.kind : c.kind === 'crisis' ? !!st.crisis : c.kind === 'quiz' ? !!st.quiz : !!st.stuck;
  if (!card || !mine) return null;
  const r = card.getBoundingClientRect();
  const scrolls = card.scrollHeight > card.clientHeight + 1;
  card.scrollTop = card.scrollHeight;
  const cr = card.getBoundingClientRect();
  const cut = [...card.querySelectorAll('h2, p, b, em, span, li, button, div')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 2 && (b.right > cr.right + 1 || b.left < cr.left - 1 || (el.children.length === 0 && el.scrollWidth > el.clientWidth + 1)); }).map((el) => `${el.tagName.toLowerCase()} "${(el.textContent || '').trim().slice(0, 28)}"`);
  const onTop = (el) => { if (!el) return false; const b = el.getBoundingClientRect(); if (b.width < 2 || b.bottom > innerHeight + 1 || b.top < -1 || b.right > innerWidth + 1) return false; const t = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); return !!t && (t === el || el.contains(t) || t.contains(el)); };
  const buttons = [...card.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 2);
  const lastOk = onTop(buttons[buttons.length - 1]);
  card.scrollTop = 0;
  return { box: [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v)), W: innerWidth, H: innerHeight, scrolls, cut: [...new Set(cut)].slice(0, 4), buttons: buttons.length, lastOk, crossOk: onTop(buttons[0]), title: (card.querySelector('h2') || {}).textContent || '' };
};

(async () => {
  const out = process.argv[2];
  let bad = 0, shown = 0;
  for (const size of SIZES) {
    const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', size);
    await h.page.waitForTimeout(6000);
    await h.page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.update({ panel: 'none' }); g.setSpeed(0); });
    await h.page.waitForTimeout(1500);
    const bank = await h.page.evaluate(() => { const b = __genesis.bank; return b && __genesis.state.campaign ? { chapters: b.CHAPTERS.length, crises: Object.keys(b.CRISES), questions: b.QUESTIONS.length, stuck: Object.keys(b.STUCK_HELP) } : null; });
    if (!bank) { console.log(size.join('x'), 'NO MISSION, OR THE PAGE DOES NOT HAND OVER ITS CARDS'); bad++; await h.browser.close(); continue; }
    const cards = [];
    for (let k = 0; k < bank.chapters; k++) cards.push([`briefing ${k + 1}`, { kind: 'brief', k }]);
    for (let k = 1; k < bank.chapters; k++) cards.push([`chapter ${k} done`, { kind: 'done', k }]);
    cards.push(['mission complete', { kind: 'end' }], ['mission failed', { kind: 'fail' }]);
    for (const key of bank.crises) cards.push([`crisis ${key}`, { kind: 'crisis', key }]);
    for (let k = 0; k < bank.questions; k++) cards.push([`question ${k + 1}`, { kind: 'quiz', k, picked: -1 }], [`question ${k + 1} answered`, { kind: 'quiz', k, picked: 0 }]);
    for (const key of bank.stuck) cards.push([`offer ${key}`, { kind: 'stuck', key }]);
    // (the page writes the mission's state afresh with every reading of the world, ten times a second, and where it
    // draws slowly those readings stand waiting in a row: a card is put up and measured within one turn of the
    // page, the page drawing it in between without giving way to them)
    await h.page.evaluate(`window.__put = ${put.toString()}; window.__measure = ${measure.toString()};`);
    const show = (c) => h.page.evaluate(async (c) => { window.__put(c); for (let i = 0; i < 12; i++) await Promise.resolve(); return window.__measure(c); }, c);
    let wrong = 0; const scroll = [];
    for (const [name, c] of cards) {
      let m = null;
      for (let tries = 0; tries < 12 && !m; tries++) { m = await show(c); if (!m) await h.page.waitForTimeout(40); }
      shown++;
      const faults = !m ? ['NOT SHOWN'] : [m.box[0] < 0 || m.box[1] < 0 || m.box[2] > m.W || m.box[3] > m.H ? `RUNS OFF THE SCREEN (${m.box.join(',')})` : '', m.cut.length ? `CUT OFF AT THE SIDE: ${m.cut.join(' | ')}` : '', m.buttons < 2 ? 'NO BUTTONS' : '', !m.lastOk ? 'ITS LAST BUTTON CANNOT BE REACHED' : '', !m.crossOk ? 'ITS CROSS CANNOT BE REACHED' : ''].filter(Boolean);
      if (m && m.scrolls) scroll.push(name);
      if (faults.length) { wrong++; bad++; console.log(`   ${size.join('x')} ${name}${m ? ` ("${m.title.slice(0, 40)}")` : ''}: ${faults.join('; ')}`); }
        if (out && ((faults.length && wrong <= 6) || name === 'mission complete' || name === 'briefing 1')) { await h.page.evaluate((c) => { window.__hold = setInterval(() => window.__put(c), 20); }, c); await h.page.waitForTimeout(300); await h.page.screenshot({ path: `${out}/card-${size[0]}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`, timeout: 120000 }).catch(() => {}); await h.page.evaluate(() => clearInterval(window.__hold)); }
    }
    await h.page.evaluate(() => __genesis.update({ campaignCard: '', quiz: null, crisis: null, stuck: null }));
    console.log(`${size.join('x').padEnd(9)} ${cards.length} cards, ${wrong} wrong; ${scroll.length} scroll${scroll.length ? ` (${scroll.slice(0, 8).join(', ')}${scroll.length > 8 ? ', ...' : ''})` : ''}`);
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? `EVERY CARD OF THE MISSION FITS (${shown} shown)` : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
