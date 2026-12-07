// The mission's own panel, used by real presses: what Insight is spent on besides experiments. No check had
// pressed it (the long play of the mission calls the page's actions and does its fieldwork only). Here, at a
// phone, a small phone, a phone on its side and a laptop, with the mission taken up at its seventh chapter and 900
// Insight in hand:
//   1. the line on the mission's card that says an instrument is affordable is pressed (or the card itself where
//      the line is out of sight): the mission's panel opens;
//   2. each of the seven instruments is bought by a press on its price, the list scrolled to it as a finger would:
//      the Insight falls by that price, the row says it is owned, and the mission's record has it;
//   3. a paper is published the same way: one more paper, the Insight down by its price, and the next one dearer;
//   4. with too little left for anything the card no longer says something is affordable, and every price left
//      in the panel is greyed;
//   5. the page is opened again: the instruments and the paper are still there;
//   6. "start the mission again" at the foot of the panel, with the browser's question answered yes: chapter 1,
//      nothing owned.
// Usage: node shoppage.cjs <out dir>      (SIZES=390x844)
const { open } = require('./h.cjs');
const SIZES = (process.env.SIZES || '390x844,360x640,844x390,1280x720').split(',').map((s) => s.split('x').map(Number));
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of SIZES) {
    const h = await open('webgl', Q + '&fresh', size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    const tag = size.join('x');
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await pause(5000);
    await page.evaluate((k) => { const seed = new URLSearchParams(location.search).get('seed'); localStorage.setItem(`genesis:campaign:${seed}`, JSON.stringify({ v: 1, seed, chapter: k, insight: 900, earned: 900, spent: 0, stars: Array(k).fill(2), minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] })); }, 6);
    const enter = async () => {
      await h.go(Q + '&fresh');
      await pause(3000);
      await page.evaluate(() => { const g = __genesis; g.scene.cam.autoOrbit = 0; g.actions.setSlowOnEvents(false); g.actions.setMode('play'); g.update({ panel: 'none', uiHidden: false }); });
      await pause(2500);
      await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); g.setSpeed(0); });
      await pause(1200);
    };
    // (time is held, and a card that came up before it was is put away: this check is of the panel)
    const clear = () => page.evaluate(() => { const g = __genesis, s = g.state; if (s.campaignCard === 'brief') g.actions.campaignBegin(); if (s.campaignCard || s.quiz || s.crisis || s.stuck || s.catastrophe) g.update({ campaignCard: '', quiz: null, crisis: null, stuck: null, catastrophe: null }); g.setSpeed(0); });
    const camp = () => page.evaluate(() => { const g = __genesis, c = g.state.campaign; const seed = new URLSearchParams(location.search).get('seed'); const rec = JSON.parse(localStorage.getItem(`genesis:campaign:${seed}`) || '{}'); return { panel: g.state.panel, chapter: c ? c.chapter : -1, insight: c ? c.insight : -1, owned: c && c.instruments ? c.instruments.slice() : [], papers: c && c.papers ? c.papers.length : 0, price: c ? c.paperPrice : -1, kept: (rec.instruments || []).length, keptPapers: (rec.papers || []).length }; });
    // Where a thing in the panel is after its list has been scrolled to it (the list alone is moved, as a finger
    // moves it), and whether it is on top there.
    const inList = (find, arg) => page.evaluate(async ({ find, arg }) => {
      const el = (new Function('arg', `return (${find})(arg)`))(arg); if (!el) return null;
      const sc = el.closest('[class*="scroll"]');
      if (sc) for (let n = 0; n < 8; n++) { const r = el.getBoundingClientRect(), w = sc.getBoundingClientRect(); if (r.bottom > w.bottom - 6) sc.scrollTop += r.bottom - w.bottom + 18; else if (r.top < w.top + 6) sc.scrollTop -= w.top - r.top + 18; else break; await new Promise((f) => setTimeout(f, 220)); }
      const r = el.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, t = document.elementFromPoint(x, y);
      return { x, y, text: (el.textContent || '').trim(), off: !!el.disabled, ok: r.width > 2 && x > 0 && y > 0 && x < innerWidth && y < innerHeight && !!t && (t === el || el.contains(t)), small: innerWidth <= 720 && (r.width < 28 || r.height < 24) ? `${Math.round(r.width)}x${Math.round(r.height)}` : '' };
    }, { find: find.toString(), arg });
    const rowButton = (name) => { const rows = [...document.querySelectorAll('[class*="campRow"]')]; const row = rows.find((r) => ((r.querySelector('b') || {}).textContent || '').trim() === name); return row ? row.querySelector('button') : null; };
    const rowSays = (name) => page.evaluate((name) => { const row = [...document.querySelectorAll('[class*="campRow"]')].find((r) => ((r.querySelector('b') || {}).textContent || '').trim() === name); return row ? (row.lastElementChild.textContent || '').trim() : 'NO ROW'; }, name);

    await enter(); await clear();
    const bank = await page.evaluate(() => { const b = __genesis.bank; return b && b.INSTRUMENTS ? b.INSTRUMENTS.map((x) => ({ id: x.id, name: x.name, cost: x.cost })) : null; });
    if (!bank) { wrong(`${tag}: THE PAGE DOES NOT HAND OVER ITS INSTRUMENTS`); await h.browser.close(); continue; }

    // 1. the mission's panel, by the line that says something is affordable
    const line = await page.evaluate(() => { const el = document.querySelector('[class*="campShop"]'); if (!el) return null; const r = el.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, t = document.elementFromPoint(x, y); return { x, y, text: (el.textContent || '').trim(), ok: y > 0 && y < innerHeight && !!t && (t === el || el.contains(t)) }; });
    const hud = await page.evaluate(() => { const el = document.querySelector('[class*="campHud"] b'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
    if (!line) wrong(`${tag}: THE MISSION'S CARD DOES NOT SAY THAT ANYTHING IS AFFORDABLE, WITH 900 IN HAND`);
    const at = line && line.ok ? line : hud;
    if (at) { await page.mouse.click(at.x, at.y); await pause(1500); }
    let c = await camp();
    console.log(`${tag} 1. ${line ? `"${line.text}"${line.ok ? ' pressed' : ' is out of sight, the card\'s title pressed'}` : 'the card\'s title pressed'}: panel "${c.panel}"`);
    if (c.panel !== 'goals') { wrong(`${tag}: THE MISSION'S PANEL DID NOT OPEN`); await page.evaluate(() => __genesis.update({ panel: 'goals' })); await pause(1200); }

    // 2. the instruments
    const boughtLines = [];
    for (const it of bank) {
      await clear();
      const b = await inList(rowButton, it.name);
      const before = (await camp()).insight;
      if (!b || !b.ok || b.off) { wrong(`${tag}: THE PRICE OF "${it.name}" CANNOT BE PRESSED (${JSON.stringify(b)})`); continue; }
      if (b.small) wrong(`${tag}: THE PRICE OF "${it.name}" IS ${b.small}, SMALL FOR A FINGER`);
      await page.mouse.click(b.x, b.y); await pause(700);
      c = await camp();
      const says = await rowSays(it.name);
      boughtLines.push(`${it.name} ${before - c.insight}`);
      if (before - c.insight !== it.cost || !c.owned.includes(it.id) || !/owned/.test(says)) wrong(`${tag}: "${it.name}" pressed at ${b.text}: Insight ${before} to ${c.insight}, owned ${c.owned.includes(it.id)}, its row says "${says}"`);
    }
    console.log(`${tag} 2. bought by a press each: ${boughtLines.join(', ')}; Insight left ${c.insight}, ${c.owned.length} of ${bank.length} owned`);

    // 3. a paper
    const paperBtn = () => { const g = [...document.querySelectorAll('[class*="toolGroup"]')].find((x) => /^Papers/.test((x.textContent || '').trim())); const row = g ? g.nextElementSibling : null; return row ? row.querySelector('button') : null; };
    await clear();
    let p = await inList(paperBtn, null);
    const b0 = await camp();
    if (!p || !p.ok || p.off) wrong(`${tag}: THE PRICE OF A PAPER CANNOT BE PRESSED (${JSON.stringify(p)})`);
    else { await page.mouse.click(p.x, p.y); await pause(700); }
    c = await camp();
    p = await inList(paperBtn, null);
    console.log(`${tag} 3. a paper at ${b0.price}: papers ${b0.papers} to ${c.papers}, Insight ${b0.insight} to ${c.insight}; the next is ${c.price} (its button says "${p ? p.text : '?'}"${p && p.off ? ', greyed' : ''})`);
    if (c.papers !== b0.papers + 1 || b0.insight - c.insight !== b0.price) wrong(`${tag}: THE PAPER WAS NOT PUBLISHED FOR ITS PRICE`);
    if (!(c.price > b0.price)) wrong(`${tag}: THE NEXT PAPER IS NOT DEARER`);

    // 4. nothing affordable now
    const left = await page.evaluate(() => ({ shop: !!document.querySelector('[class*="campShop"]'), live: [...document.querySelectorAll('[class*="campRow"] button')].filter((b) => !b.disabled).map((b) => (b.textContent || '').trim()) }));
    console.log(`${tag} 4. with ${c.insight} left: the card ${left.shop ? 'STILL SAYS SOMETHING IS AFFORDABLE' : 'says nothing is affordable'}; prices that can still be pressed: ${left.live.length ? left.live.join(', ') : 'none'}`);
    if (c.insight < c.price && (left.shop || left.live.length)) wrong(`${tag}: SOMETHING IS OFFERED THAT CANNOT BE PAID FOR`);
    if (out) await page.screenshot({ path: `${out}/shop-${size[0]}.png`, timeout: 120000 }).catch(() => {});

    // 5. opened again
    await enter(); await clear();
    const again = await camp();
    console.log(`${tag} 5. the page opened again: ${again.owned.length} instruments, ${again.papers} paper, Insight ${again.insight}, chapter ${again.chapter + 1}`);
    if (again.owned.length !== c.owned.length || again.papers !== c.papers || again.insight < c.insight || again.insight > c.insight + 3) wrong(`${tag}: WHAT WAS BOUGHT WAS NOT KEPT`);

    // 6. the mission begun again from the foot of the panel
    await page.evaluate(() => __genesis.update({ panel: 'goals' })); await pause(1200);
    const restart = () => [...document.querySelectorAll('[class*="side"] button')].find((x) => /start the mission again/i.test(x.textContent || '')) || null;
    const r = await inList(restart, null);
    if (!r || !r.ok) wrong(`${tag}: "START THE MISSION AGAIN" CANNOT BE PRESSED (${JSON.stringify(r)})`);
    else { await page.mouse.click(r.x, r.y); await pause(1500); }
    const fresh = await camp();
    console.log(`${tag} 6. "start the mission again" pressed and answered yes: chapter ${fresh.chapter + 1}, ${fresh.owned.length} instruments, ${fresh.papers} papers, Insight ${fresh.insight}`);
    if (fresh.chapter !== 0 || fresh.owned.length || fresh.papers) wrong(`${tag}: THE MISSION DID NOT BEGIN AGAIN`);

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE MISSION\'S PANEL SELLS WHAT IT SAYS, AND KEEPS IT' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
