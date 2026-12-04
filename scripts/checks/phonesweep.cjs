// Every panel at the size of a phone held upright (390 by 844), in a world that has a history: for each, whether
// anything in it runs off the side of the screen, whether the page can be scrolled sideways, whether text lies on
// top of other text in the time bar, and a picture to look at. Layout does not depend on the graphics card, so this
// can be judged in a headless browser.
// Usage: node phonesweep.cjs <out dir> [age to skip to, default 4] [width height, default 390 844]
// (at another size, say 1280 720 for a small laptop, it also reports anything cut off at the bottom of the screen;
// at every size it reports a narration line lying across the open panel)
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2], era = Number(process.argv[3] || 4), size = [Number(process.argv[4] || 390), Number(process.argv[5] || 844)];
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', size);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); if (__genesis.state.welcome) __genesis.actions.setMode('experiment'); __genesis.actions.endTour(); __genesis.actions.skipTo(e); }, era);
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
      // (inside something that scrolls sideways or clips, it is not off the screen)
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const ps = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(ps.overflowX + ps.overflowY)) { const pr = p.getBoundingClientRect(); if (pr.right <= W + 1 && pr.left >= -1) { clipped = true; break; } } }
      if (clipped) continue;
      if (r.bottom > H + 2 && r.top < H) below.push(`${el.tagName.toLowerCase()} "${(el.textContent || '').trim().slice(0, 30)}" to ${Math.round(r.bottom)}`);
      if (r.right > W + 2 || r.left < -2) off.push(`${el.tagName.toLowerCase()} "${(el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    // (does the open panel lie over the time bar's buttons?)
    const bar = [...document.querySelectorAll('button')].filter((b) => /^(1x|Epoch|Chronicle)$/.test((b.textContent || '').trim())).map((b) => b.getBoundingClientRect());
    const head = [...document.querySelectorAll('h2')].filter((x) => x.getBoundingClientRect().height > 0).pop();
    let panel = null;
    for (let p = head; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.position === 'absolute' || cs.position === 'fixed') { panel = p.getBoundingClientRect(); break; } }
    const covered = panel ? bar.filter((b) => b.left < panel.right && b.right > panel.left && b.top < panel.bottom && b.bottom > panel.top).length : 0;
    // (does the narration line lie across the open panel?)
    const told = [...document.querySelectorAll('[class*="narration"]')].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2);
    const across = panel ? told.filter((b) => b.left < panel.right && b.right > panel.left && b.top < panel.bottom && b.bottom > panel.top).length : 0;
    return { across, told: told.length, sideways: document.documentElement.scrollWidth > W + 1, off: off.slice(0, 5), offCount: off.length, below: below.slice(0, 4), belowCount: below.length, covered, screen: [W, H] };
  });
  const shot = async (name) => { /* (the interface fades back in over most of a second when the pointer moves) */ await h.page.mouse.move(195, 300); await h.page.waitForTimeout(1600); await h.page.screenshot({ path: `${out}/${size[0] > 720 ? 'wide' : 'phone'}-${name}.png`, timeout: 120000 }).catch((e) => console.log('shot failed', String(e).slice(0, 60))); };
  const report = async (name) => { /* (the interface fades out when the pointer is still, and what has faded is not measured) */ await h.page.mouse.move(180 + Math.random() * 30, 300); await h.page.waitForTimeout(1600); const m = await measure();
    // (a sheet lies over the time bar, so it has to be solid: through a see-through one the bar's labels read between its lines)
    const ground = await h.page.evaluate(() => { const el = [...document.querySelectorAll('h2')].filter((x) => x.getBoundingClientRect().height > 0).pop(); for (let p = el; p; p = p.parentElement) { const cs = getComputedStyle(p), r = p.getBoundingClientRect(); if (cs.position === 'absolute' && r.bottom >= innerHeight - 2 && r.width > innerWidth * 0.9) return cs.backgroundColor; } return ''; });
    if (/rgba\(/.test(ground) && !/, 1\)$/.test(ground)) console.log(name.padEnd(12), 'ITS SHEET IS SEE-THROUGH:', ground); const top = await h.page.evaluate(() => { const els = [...document.querySelectorAll('h2')].filter((x) => x.getBoundingClientRect().height > 0); return els.length ? Math.round(els[els.length - 1].getBoundingClientRect().top) : -1; }); if (size[0] <= 720 && top >= 0 && top < 120) console.log(name.padEnd(12), 'ITS HEADING IS AT THE TOP OF THE SCREEN, over the title:', top); console.log(name.padEnd(12), m.offCount ? `OFF THE SCREEN ${m.offCount}: ${m.off.join(' | ')}` : 'fits', m.sideways ? 'PAGE SCROLLS SIDEWAYS' : '', size[0] > 720 && m.belowCount ? `CUT OFF AT THE BOTTOM ${m.belowCount}: ${m.below.join(' | ')}` : '', size[0] > 720 && m.covered ? `LIES OVER ${m.covered} OF THE TIME BAR'S BUTTONS` : '', m.across ? 'THE NARRATION LIES ACROSS IT' : '', name === 'none' ? `(narration lines shown: ${m.told})` : ''); await shot(name); };
  for (const panel of ['none', 'chronicle', 'tree', 'guide', 'peoples', 'archive', 'ground', 'goals', 'system', 'map', 'settings', 'tools', 'help', 'graphs', 'microscope']) {
    await h.page.evaluate((p) => __genesis.update({ panel: p }), panel);
    // (under a software renderer a panel takes up to three seconds to finish sliding in)
    await h.page.waitForTimeout(size[0] > 720 ? 4000 : 1800);
    await report(panel);
  }
  // the panels reached from the Peoples panel, on the largest living country
  const realm = await h.page.evaluate(() => { const r = __genesis.state.realms.filter((x) => x.ended < 0).sort((a, b) => b.pop - a.pop)[0]; return r ? r.id : -1; });
  for (const [name, act] of [['nation', (id) => __genesis.actions.openNation(id)], ['dynasty', (id) => __genesis.actions.openDynasty(id)], ['diplomacy', () => __genesis.actions.openDiplomacy()], ['market', () => __genesis.actions.openMarket()], ['legends', () => __genesis.actions.openLegends()], ['gallery', () => __genesis.actions.openGallery()], ['tongues', () => __genesis.actions.openLanguages()]]) {
    if (realm < 0) break;
    await h.page.evaluate(`(${act.toString()})(${realm})`);
    await h.page.waitForTimeout(size[0] > 720 ? 4500 : 2500);
    await report(name);
  }
  console.log('console:', [...new Set(h.log)].filter((x) => !x.includes('ReadPixels')).slice(0, 6).join('\n') || 'clean');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
