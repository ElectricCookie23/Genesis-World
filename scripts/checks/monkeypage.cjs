// A hand that presses things at random. A world is skipped to a late age; then, some hundreds of times, a panel is
// opened at random or one of the buttons, links, lists or sliders showing in the interface is pressed at random, and
// after each press the console is read. Nothing a visitor can press should write an error there or leave the page
// without an interface. The presses are drawn from a seed, so a run that finds something can be run again; what was
// pressed just before each error is printed with it. Left alone on purpose: starting a new world, deleting or
// loading a saved planet, the downloads (book, picture, film), which leave the page or the session, and the speeds
// and the skip list: the world stands still while it is pressed. Stops after twenty-two minutes of pressing.
// Usage: node monkeypage.cjs <out dir> [presses, default 400] [seed of the presses, default 1] [age to skip to, default 4]
// SIZE=<width>x<height> sets the screen (default 1280x800); TOUCH=1 gives it a touch screen; EACH=1 prints every press.
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2], presses = Number(process.argv[3] || 400), seed0 = Number(process.argv[4] || 1), era = Number(process.argv[5] || 4);
  let seed = seed0 >>> 0;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // (SIZE=390x844 presses at a phone's size; with TOUCH=1 as well the page takes itself for a phone)
  const size = (process.env.SIZE || '1280x800').split('x').map(Number);
  const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', size);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
  const t0 = Date.now();
  for (;;) { await h.page.waitForTimeout(8000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? { topEra: s.topEra ?? -1, skipTo: s.skipTo ?? null } : null; }); if (s && s.skipTo === null && s.topEra >= era) break; if (Date.now() - t0 > 25 * 60000) { console.log('gave up waiting for the skip'); break; } }
  // (time stands still to begin with: under the software renderer a late age draws less than a frame a second as it is)
  await h.page.evaluate(() => __genesis.actions.setSpeed(0));
  await h.page.waitForTimeout(3000);
  const PANELS = ['chronicle', 'tree', 'guide', 'peoples', 'archive', 'ground', 'goals', 'system', 'map', 'settings', 'tools', 'help', 'graphs', 'microscope', 'designer', 'section', 'nation', 'dynasty', 'diplomacy', 'market', 'legends', 'gallery', 'tongues'];
  const recent = [];
  const problems = [];
  let seen = h.log.length, done = 0, pressed = 0;
  const began = Date.now();
  console.log(`arrived at the age after ${Math.round((began - t0) / 1000)} s`);
  for (let i = 0; i < presses; i++) {
    let what = '';
    const roll = rnd();
    if (roll < 0.12) {
      const panel = PANELS[Math.floor(rnd() * PANELS.length)];
      what = `open ${panel}`;
      await h.page.evaluate((p) => { const g = __genesis, s = g.state; const realm = s.realms.filter((x) => x.ended < 0).sort((a, b) => b.pop - a.pop)[0]; if (p === 'nation' && realm) g.actions.openNation(realm.id); else if (p === 'dynasty' && realm) g.actions.openDynasty(realm.id); else if (p === 'diplomacy') g.actions.openDiplomacy(); else if (p === 'market') g.actions.openMarket(); else if (p === 'legends') g.actions.openLegends(); else if (p === 'gallery') g.actions.openGallery(); else if (p === 'tongues') g.actions.openLanguages(); else g.update({ panel: p }); }, panel);
    } else {
      // one of the things showing that can be pressed, chosen by the roll
      what = await h.page.evaluate(({ r1, r2 }) => {
        const ui = document.getElementById('ui');
        // (and the speeds and the list of ages to skip to: the world stands still throughout, since under the software
        // renderer a history that is running makes every press take minutes. The time bar of December 2026 writes its
        // speeds "10×" and has a button to pause, which pressed twice starts time again: those are left alone too, and
        // whatever else starts time, a way to play or an experiment, has it stopped again after the press. A rewind
        // asks first, and the browser of the checks answers no.)
        const skip = /new seed|new world|delete|^load$|save|download|book|record|gif|photo|copy link|postcard|film|hands-off|^1x|^10x|^history|^100x|^1000x|^epoch|^[0-9]+×|^pause|^play \(|^❚❚|^▶|skip to|stop skip|^rewind to/i;
        const all = [...ui.querySelectorAll('button, select, input[type="range"], input[type="checkbox"], svg [style*="cursor: pointer"], canvas')].filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
          if (el.disabled) return false;
          const label = `${el.tagName === 'SELECT' ? [...el.options].map((o) => o.textContent).join(' ') : (el.textContent || '').trim()} ${el.title || ''}`.trim();
          // (a button that is only a picture has its name in its title: either may be what marks it as left alone)
          return !skip.test(label) && !skip.test((el.title || '').trim());
        });
        if (!all.length) return 'nothing to press';
        const el = all[Math.floor(r1 * all.length)];
        const label = `${el.tagName.toLowerCase()} "${((el.textContent || '').trim() || el.title || '').slice(0, 40)}"`;
        if (el.tagName === 'SELECT') { const opts = [...el.options].filter((o) => !o.disabled); const o = opts[Math.floor(r2 * opts.length)]; if (o) { el.value = o.value; el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true })); } return `${label} to "${o ? o.textContent.trim().slice(0, 30) : ''}"`; }
        if (el.tagName === 'INPUT' && el.type === 'range') { const lo = Number(el.min || 0), hi = Number(el.max || 100); el.value = String(lo + (hi - lo) * r2); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return `${label} slid to ${el.value}`; }
        if (el.tagName === 'CANVAS' || el.tagName !== 'BUTTON' && el.tagName !== 'INPUT') { const r = el.getBoundingClientRect(); const x = r.left + r.width * (0.1 + 0.8 * r1), y = r.top + r.height * (0.1 + 0.8 * r2); for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: x, clientY: y, button: 0 })); return `${label} clicked at ${Math.round(x)},${Math.round(y)}`; }
        el.click();
        return label;
      }, { r1: rnd(), r2: rnd() });
      pressed++;
    }
    recent.push(what); if (recent.length > 6) recent.shift();
    if (process.env.EACH) console.log(`  ${i}: ${what.slice(0, 90)} (${Math.round((Date.now() - began) / 1000)} s)`);
    await h.page.waitForTimeout(350 + Math.floor(rnd() * 500));
    // walking, the sky and a film take the interface away on purpose: come back from them
    const state = await h.page.evaluate(() => { const s = __genesis.state; const st = { walking: !!s.walking, sky: !!s.skyView, film: !!s.film, ui: !!document.getElementById('ui') && document.getElementById('ui').children.length > 0, speed: s.stats ? s.stats.yearsPerSecond : -1 }; if (s.walking) __genesis.actions.setWalking(false); if (s.skyView) __genesis.actions.setSkyView(false); if (s.film) __genesis.actions.stopFilm(); if (s.uiHidden || s.postcard) __genesis.update({ uiHidden: false, postcard: false }); if (s.speedIndex !== 0) __genesis.actions.setSpeed(0); return st; }).catch((e) => ({ dead: String(e).slice(0, 120) }));
    if (state.dead || state.ui === false) { problems.push({ at: i, what: state.dead ? `the page stopped answering: ${state.dead}` : 'the interface is gone', before: [...recent] }); break; }
    const fresh = h.log.slice(seen).filter((x) => !x.includes('ReadPixels'));
    seen = h.log.length;
    if (fresh.length) problems.push({ at: i, what: [...new Set(fresh)].slice(0, 3).join(' || '), before: [...recent] });
    done++;
    if (done % 25 === 0) console.log(`  ${done} turns, ${problems.length} problems, ${Math.round((Date.now() - began) / 1000)} s; last: ${what.slice(0, 70)}`);
    if (problems.length >= 12 || Date.now() - began > 22 * 60000) break;
  }
  console.log(`${done} turns (${pressed} presses, the rest panels opened), from seed ${seed0}; ${problems.length} problems`);
  for (const p of problems) { console.log(`\nat turn ${p.at}: ${p.what.slice(0, 600)}`); console.log('   just before:', p.before.join('  >  ')); }
  await h.page.screenshot({ path: `${out}/monkey-${seed0}.png`, timeout: 120000 }).catch(() => {});
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
