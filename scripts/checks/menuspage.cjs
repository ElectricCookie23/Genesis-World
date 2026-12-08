// The two lists on the rail, "Go to" and "More", opened by a real press at a small phone, a phone, a phone on its
// side, a tablet upright and a laptop. At each: the list is wholly on the screen (it may scroll inside itself, and
// then every line can be scrolled to), no line is cut at the side, and a press on each line that opens a panel opens
// that panel. Added 2026-12-05 with the map and the peoples put into "More": eight lines are taller than a phone on
// its side.
// Usage: node menuspage.cjs <out dir>      (SIZES=844x390 for some sizes only; ERA=7 for a world with towns)
const { open } = require('./h.cjs');
const SIZES = (process.env.SIZES || '360x640,390x844,844x390,768x1024,1280x720').split(',').map((s) => s.split('x').map(Number));
(async () => {
  const out = process.argv[2], era = Number(process.env.ERA || 0);
  let bad = 0;
  for (const size of SIZES) {
    const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60' + (era ? '' : '&fresh'), size);
    await h.page.waitForTimeout(6000);
    if (era) {
      await h.page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, era);
      const t0 = Date.now();
      for (;;) { await h.page.waitForTimeout(8000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (s === null || Date.now() - t0 > 40 * 60000) break; }
    }
    await h.page.evaluate(() => { __genesis.setSpeed(0); __genesis.update({ panel: 'none' }); });
    await h.page.waitForTimeout(800);
    const tap = async (x, y) => { if (size[0] < 500) await h.page.touchscreen.tap(x, y).catch(() => h.page.mouse.click(x, y)); else await h.page.mouse.click(x, y); };
    for (const menu of ['go to', 'more']) {
      const name = `${size.join('x')} "${menu}"`;
      const tab = () => h.page.evaluate((m) => { const el = document.querySelector(`[data-rail="${m}"]`); if (!el) return null; const b = el.getBoundingClientRect(); return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, open: el.getAttribute('aria-expanded') === 'true' }; }, menu);
      const openIt = async () => { const t = await tab(); if (!t) return false; if (!t.open) { await tap(t.x, t.y); await h.page.waitForTimeout(500); } return true; };
      if (!(await openIt())) { bad++; console.log(`   ${name}: NO SUCH TAB`); continue; }
      const m = await h.page.evaluate(() => {
        const list = document.querySelector('[role="menu"]'); if (!list) return null;
        const b = list.getBoundingClientRect();
        const items = [...list.querySelectorAll('[role="menuitem"]')];
        const cut = items.filter((el) => { const r = el.getBoundingClientRect(); return r.right > b.right + 1 || r.left < b.left - 1 || [...el.children].some((c) => c.scrollWidth > c.clientWidth + 1); }).map((el) => (el.textContent || '').slice(0, 20));
        // each line in turn brought into the list's own window, and looked for on top
        const hidden = [];
        for (const el of items) {
          el.scrollIntoView({ block: 'nearest' });
          const r = el.getBoundingClientRect(), t = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
          if (r.top < -1 || r.bottom > innerHeight + 1 || !t || !(t === el || el.contains(t))) hidden.push((el.firstChild && el.firstChild.textContent) || '?');
        }
        list.scrollTop = 0;
        return { box: [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v)), W: innerWidth, H: innerHeight, scrolls: list.scrollHeight > list.clientHeight + 1, lines: items.map((el) => ({ text: (el.firstChild && el.firstChild.textContent) || '?', off: el.disabled })), cut, hidden };
      });
      if (!m) { bad++; console.log(`   ${name}: A PRESS DID NOT OPEN THE LIST`); continue; }
      const faults = [m.box[0] < 0 || m.box[1] < 0 || m.box[2] > m.W || m.box[3] > m.H ? `THE LIST RUNS OFF THE SCREEN (${m.box.join(',')} on ${m.W}x${m.H})` : '', m.cut.length ? `CUT AT THE SIDE: ${m.cut.join(' | ')}` : '', m.hidden.length ? `CANNOT BE REACHED: ${m.hidden.join(', ')}` : ''].filter(Boolean);
      if (out) await h.page.screenshot({ path: `${out}/menu-${size[0]}-${menu.replace(' ', '')}.png`, timeout: 120000 }).catch(() => {});
      // a press on each line of "More": its panel opens (the lines of "Go to" fly the camera, and are not pressed)
      let pressed = 0;
      if (menu === 'more') for (let k = 0; k < m.lines.length; k++) {
        if (m.lines[k].off) continue;
        if (!(await openIt())) break;
        const at = await h.page.evaluate((k) => { const el = document.querySelectorAll('[role="menu"] [role="menuitem"]')[k]; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; }, k);
        if (!at) { faults.push(`LINE ${k + 1} IS GONE`); continue; }
        await tap(at.x, at.y); await h.page.waitForTimeout(700);
        const got = await h.page.evaluate(() => ({ panel: __genesis.state.panel, list: !!document.querySelector('[role="menu"]') }));
        if (got.panel === 'none' || got.list) faults.push(`A PRESS ON "${m.lines[k].text}" OPENED NOTHING`); else pressed++;
        await h.page.evaluate(() => __genesis.update({ panel: 'none' })); await h.page.waitForTimeout(300);
      } else { await h.page.keyboard.press('Escape'); await h.page.waitForTimeout(300); }
      if (faults.length) bad++;
      console.log(`${name.padEnd(20)} ${m.lines.length} lines (${m.lines.map((l) => l.text).join(', ')})${m.scrolls ? ', scrolls' : ''}${pressed ? `, ${pressed} pressed` : ''}  ${faults.join('; ') || 'fits'}`);
    }
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'BOTH LISTS FIT AND EVERY LINE OF "MORE" OPENS ITS PANEL' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
