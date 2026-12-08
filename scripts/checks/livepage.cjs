// The published site, as a visitor meets it: does it open, and does "Begin in any age" open the ready-made ages
// that were made with it? (A local build has no ready-made ages beside it, so this can only be asked of the site.)
//   1. the page opens and the Ages panel lists the ages of the published list, the dawn of history among them;
//   2. a press on an age in history ("Age of Walls") opens that world: its year is the age's year or a little
//      after (time runs on), its history is live, its towns are there, the panel is put away;
//   3. a press on an age before history ("The first fires") opens that one;
//   4. nothing is written to the console.
// readyage.cjs asks the other half: that such an age is, to the bit, the world the page grows by itself.
// Usage: node livepage.cjs [out dir]     (BASE=https://.../ ending in a slash; the published site by default)
process.env.BASE = process.env.BASE || 'https://electriccookie23.github.io/Genesis-World/';
const { open } = require('./h.cjs');
const { execFileSync } = require('child_process');
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const index = JSON.parse(execFileSync('curl', ['-sS', '--fail', '-L', '--max-time', '120', `${process.env.BASE}worlds/amber-reef-101/index.json`], { maxBuffer: 1 << 24 }).toString());
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', [1280, 720]);
  const page = h.page;
  const pause = (ms) => page.waitForTimeout(ms);
  const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/live-${name}.png`, timeout: 120000 }).catch(() => {}); };
  await pause(4000);
  // ---- 1. the list
  await page.evaluate(() => { const g = __genesis; g.update({ panel: 'ages', hintStep: 99 }); });
  await page.waitForFunction(() => !!__genesis.state.ready, null, { timeout: 120000 }).catch(() => {});
  await pause(3000);
  const list = await page.evaluate(() => [...document.querySelectorAll('button[title^="Begin in the "]')].map((b) => ({ title: b.getAttribute('title'), text: (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 140) })));
  console.log(`${process.env.BASE} (ages made ${index.made}): the Ages panel offers ${list.length} ready-made ages; the list published has ${index.ages.length}`);
  if (list.length !== index.ages.length) wrong('THE PANEL DOES NOT OFFER THE AGES PUBLISHED');
  const dawn = list.find((x) => /where history begins/.test(x.text));
  console.log(`   the dawn of history on the panel: ${dawn ? '"' + dawn.text + '"' : 'NOT SAID'}`);
  if (!dawn) wrong('NO AGE IS MARKED AS WHERE HISTORY BEGINS');
  await shot('ages');
  // ---- 2 and 3. begin in an age
  for (const key of ['walls', 'fires']) {
    const age = index.ages.find((a) => a.key === key);
    if (!age) { wrong(`NO AGE "${key}" IN THE PUBLISHED LIST`); continue; }
    await page.evaluate(() => __genesis.update({ panel: 'ages' }));
    await pause(2500);
    const t0 = Date.now();
    // (a real press, on the middle of the card once it stands still: under the software renderer a panel comes in over seconds)
    const at = async () => page.evaluate((title) => { const b = [...document.querySelectorAll('button[title^="Begin in the "]')].find((x) => x.getAttribute('title') === title); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, free: !!top && b.contains(top), off: b.disabled }; }, `Begin in the ${age.name}`);
    let spot = await at(), pressed = false;
    for (let i = 0; i < 20 && spot; i++) { await pause(1000); const next = await at(); if (next && Math.abs(next.x - spot.x) < 1 && Math.abs(next.y - spot.y) < 1 && next.free && !next.off) { await page.mouse.click(next.x, next.y); pressed = true; break; } spot = next; }
    if (!pressed) { wrong(`"${age.name}" COULD NOT BE PRESSED`); continue; }
    const arrived = await page.waitForFunction((y) => { const s = __genesis.state; return !s.readyBusy && s.stats && s.stats.simYear >= y && s.stats.simYear < y + 20000; }, age.year, { timeout: 240000 }).then(() => true).catch(() => false);
    const took = (Date.now() - t0) / 1000;
    await pause(6000);
    const now = await page.evaluate(() => { const g = __genesis, s = g.state; return { year: s.stats.simYear, history: !!s.stats.history, towns: (s.settlements || []).filter((t) => t.ruined < 0).length, panel: s.panel, notice: s.notice || '', busy: s.readyBusy || '', speed: s.speedIndex, kinds: [...s.species.values()].filter((x) => x.extinctYear < 0).length }; });
    console.log(`"${age.name}" pressed: ${arrived ? `the world stands at year ${Math.round(now.year).toLocaleString('en')} after ${took.toFixed(0)} s (the age begins in ${Math.round(age.year).toLocaleString('en')})` : `NOT OPENED after ${took.toFixed(0)} s (year ${Math.round(now.year).toLocaleString('en')}, "${now.busy}")`}; history ${now.history ? 'live' : 'not begun'}; ${now.towns} towns (the list says ${age.towns}); ${now.kinds} kinds alive; the panel "${now.panel}"; it says "${now.notice.slice(0, 90)}"`);
    if (!arrived) { wrong(`"${age.name}" DID NOT OPEN`); continue; }
    if (key === 'walls' && !now.history) wrong('AN AGE OF HISTORY OPENED WITHOUT ITS HISTORY');
    if (key === 'fires' && now.history) wrong('THE FIRST FIRES OPENED WITH HISTORY ALREADY BEGUN');
    if (age.towns > 0 && now.towns === 0) wrong(`"${age.name}" OPENED WITHOUT ITS TOWNS`);
    if (now.panel === 'ages') wrong('THE AGES PANEL STAYS OVER THE WORLD IT OPENED');
    await shot(key);
  }
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 4).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'THE PUBLISHED SITE OPENS, AND ITS READY-MADE AGES OPEN' : `${bad} THINGS WRONG`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
