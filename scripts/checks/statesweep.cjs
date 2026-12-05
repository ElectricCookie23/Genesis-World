// What is on the screen that is not a panel, at a given screen size, in a world that has a history: the first hint,
// a milestone, the banner of a new age, a notice, the card of a selected kind of animal, the card of why something
// happened, the three panels the panel sweep does not open (the designer, the cross-section, a town's site), walking
// and the view of the sky, the alert of a mass extinction and the title screen. For each: whether anything runs off the side of the screen or off the bottom, whether the
// page can be scrolled sideways, and a picture to look at. Layout does not depend on the graphics card.
// Usage: node statesweep.cjs <out dir> [age to skip to, default 4] [width height, default 390 844]
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2], era = Number(process.argv[3] || 4), size = [Number(process.argv[4] || 390), Number(process.argv[5] || 844)];
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', size);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
  const t0 = Date.now();
  for (;;) { await h.page.waitForTimeout(8000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? { topEra: s.topEra ?? -1, skipTo: s.skipTo ?? null } : null; }); if (s && s.skipTo === null && s.topEra >= era) break; if (Date.now() - t0 > 20 * 60000) { console.log('gave up waiting for the skip'); break; } }
  await h.page.evaluate(() => __genesis.actions.setSpeed(0));
  await h.page.waitForTimeout(3000);
  const measure = () => h.page.evaluate(() => {
    const W = innerWidth, H = innerHeight;
    const off = [], below = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.tagName === 'CANVAS' || el.tagName === 'OPTION') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) continue;
      let clipped = false, faded = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const ps = getComputedStyle(p); if (Number(ps.opacity) === 0) faded = true; if (/(auto|scroll|hidden|clip)/.test(ps.overflowX + ps.overflowY)) { const pr = p.getBoundingClientRect(); if (pr.right <= W + 1 && pr.left >= -1 && pr.bottom <= H + 1) { clipped = true; break; } } }
      if (clipped || faded) continue;
      const what = `${el.tagName.toLowerCase()} "${(el.textContent || '').trim().slice(0, 30)}"`;
      if (r.bottom > H + 2 && r.top < H) below.push(`${what} to ${Math.round(r.bottom)}`);
      if (r.right > W + 2 || r.left < -2) off.push(`${what} ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    // (does a line of narration lie across a card or a panel?)
    const told = [...document.querySelectorAll('[class*="narration"]')].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2);
    const boxes = [...document.querySelectorAll('[class*="card"], [class*="side"]')].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 40 && r.height > 40);
    const across = told.some((t) => boxes.some((b) => t.left < b.right && t.right > b.left && t.top < b.bottom && t.bottom > b.top));
    return { across, told: told.length, sideways: document.documentElement.scrollWidth > W + 1, off: off.slice(0, 4), offCount: off.length, below: below.slice(0, 3), belowCount: below.length };
  });
  let bad = 0;
  const report = async (name) => {
    await h.page.mouse.move(180 + Math.random() * 30, 300);
    await h.page.waitForTimeout(4000);
    const m = await measure();
    if (m.offCount || m.belowCount || m.sideways || m.across) bad++;
    console.log(name.padEnd(12), m.offCount ? `OFF THE SIDE ${m.offCount}: ${m.off.join(' | ')}` : 'fits', m.belowCount ? `OFF THE BOTTOM ${m.belowCount}: ${m.below.join(' | ')}` : '', m.sideways ? 'PAGE SCROLLS SIDEWAYS' : '', m.across ? 'THE NARRATION LIES ACROSS IT' : '', `(narration ${m.told ? 'shown' : 'not shown'})`);
    await h.page.screenshot({ path: `${out}/state-${size[0]}-${name}.png`, timeout: 120000 }).catch((e) => console.log('shot failed', String(e).slice(0, 60)));
  };
  const clear = { panel: 'none', hintStep: 9, milestone: null, eraBanner: null, notice: '', selectedSpecies: -1, whyEvent: -1, chronicleLine: 'A line of narration long enough to fill its whole width on any screen, so that where it ends is where the widest line would end, and then a little more to be sure of it.' };
  const set = (patch) => h.page.evaluate(({ clear, patch }) => __genesis.update({ ...clear, ...patch }), { clear, patch });
  await set({ hintStep: 0 }); await report('hint');
  const ev = await h.page.evaluate(() => { const g = __genesis, evs = g.state.chronicle.map((id) => g.state.events[id]).filter(Boolean); const long = [...evs].sort((a, b) => (b.title.length + b.description.length) - (a.title.length + a.description.length))[0]; const caused = evs.filter((e) => (e.causes || []).length > 0).pop(); return { long: long ? long.id : -1, caused: caused ? caused.id : -1 }; });
  // (a milestone is put up through the page's own queue, as the longest title and text the world has, dated now so
  // that it is not dropped as long past; it must stay inside the screen and above the time bar. Since the interface
  // of December 2026 a milestone is a card in the feed of great events, not a title across the screen)
  await set({});
  await h.page.evaluate((id) => { const g = __genesis; g.toast({ ...g.state.events[id], simYear: g.state.stats.simYear }); }, ev.long);
  // (measured a second time once it is found: the card slides in from the side, and caught on its way it is off the screen)
  let toast = null;
  const card = () => h.page.evaluate(() => { const t = document.querySelector('[class*="feedCard"]'); if (!t) return null; const r = t.getBoundingClientRect(), h1 = t.querySelector('b'); return { left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), wide: h1 ? h1.scrollWidth > h1.clientWidth + 1 : false, words: (t.textContent || '').length, screen: [innerWidth, innerHeight] }; });
  for (let i = 0; i < 12 && !toast; i++) { await h.page.waitForTimeout(700); toast = await card(); }
  if (toast) { await h.page.waitForTimeout(2500); toast = (await card()) || toast; await h.page.screenshot({ path: `${out}/state-${size[0]}-milestone.png`, timeout: 120000 }).catch(() => {}); }
  await h.page.waitForTimeout(7000);
  const toastBad = !toast || toast.left < -2 || toast.right > toast.screen[0] + 2 || toast.bottom > toast.screen[1] - 60 || toast.wide;
  if (toastBad) bad++;
  console.log('milestone   ', toast ? JSON.stringify(toast) : 'not drawn', toastBad ? 'DOES NOT FIT' : 'fits');
  await set({ eraBanner: { title: 'The Age of Thinking Engines', nation: 'Renegkhhellenedne', own: 'Rese Tek Wuyere Nuhhhe in their own tongue', earth: 'much as the age of machines was on Earth', year: 1 } }); await report('banner');
  await set({ notice: 'The skip stopped short of the Age of Thinking Engines: its people settled into the long peace in the Age of Engines.' }); await report('notice');
  const sp = await h.page.evaluate(() => { const s = __genesis.state; const a = [...s.species.values()].filter((x) => x && x.extinctYear < 0).sort((x, y) => (y.pop || 0) - (x.pop || 0))[0]; return a ? a.id : -1; });
  if (sp >= 0) { await set({}); await h.page.evaluate((id) => __genesis.actions.selectSpecies(id), sp); await report('species'); } else console.log('species      (no living kind found in the page\'s list)');
  if (ev.caused >= 0) { await set({ whyEvent: ev.caused }); await report('why'); } else console.log('why          (no event with causes)');
  await set({ panel: 'designer' }); await report('designer');
  await set({ panel: 'section' }); await report('section');
  const town = await h.page.evaluate(() => { const t = [...(__genesis.state.settlements || [])].filter((x) => x.ruined < 0).sort((x, y) => y.pop - x.pop)[0]; return t ? t.id : -1; });
  if (town >= 0) { await set({}); await h.page.evaluate((id) => __genesis.actions.openSite(id), town); await report('site'); } else console.log('site         (no town standing)');
  await set({});
  await h.page.evaluate(() => __genesis.actions.setWalking(true)); await report('walking');
  await h.page.evaluate(() => __genesis.actions.setWalking(false));
  await h.page.waitForTimeout(1500);
  await h.page.evaluate(() => __genesis.actions.setSkyView(true)); await report('sky');
  await h.page.evaluate(() => __genesis.actions.setSkyView(false));
  // (the two things that take the whole screen since December 2026: the alert a mass extinction puts up, here with
  // the longest title and text the world has, and the title screen that asks how to play)
  await set({ catastrophe: { id: ev.long, resume: 0, alive: 36 } }); await report('alert');
  await set({ catastrophe: null, welcome: true }); await report('title');
  await set({ welcome: false });
  console.log(bad === 0 ? 'EVERYTHING FITS' : `${bad} STATES DO NOT FIT`);
  console.log('console:', [...new Set(h.log)].filter((x) => !x.includes('ReadPixels')).slice(0, 6).join('\n') || 'clean');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
