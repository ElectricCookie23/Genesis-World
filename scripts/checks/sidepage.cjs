// Every side panel holds what it shows and no more. A side panel cuts off what reaches past its edge, and a thing
// cut off there still counts as its inside: the faint mark of the age in its corner hung 34 points over the right
// and lower edge, so every panel was 34 wider and taller inside than it looks. Its content could be moved sideways
// (by a script, by a selection dragged to the edge), and the three short panels, which scroll when they are too
// tall (the map, the cross-section, the microscope), scrolled down 34 points into nothing (decision 293). Here every
// panel is opened in a world of animals and pushed as far right and down as it goes: none may move sideways, and
// none may move down further than its content reaches.
// Usage: node sidepage.cjs [sizes, default 1280x720,390x844]   (the second with TOUCH=1 is a phone's sheet)
const { open } = require('./h.cjs');
(async () => {
  let bad = 0;
  for (const size of (process.argv[2] || '1280x720,390x844').split(',').map((x) => x.split('x').map(Number))) {
    const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    await pause(4000);
    await h.warp(30);
    await page.evaluate(() => { const g = __genesis; g.update({ uiHidden: false, panel: 'none' }); g.setSpeed(0); });
    const seen = [];
    for (const p of ['chronicle', 'notebook', 'tree', 'help', 'tools', 'settings', 'map', 'section', 'guide', 'peoples', 'graphs', 'goals', 'system', 'microscope', 'archive', 'ground', 'ages']) {
      await page.evaluate((p) => __genesis.update({ panel: p }), p);
      await pause(2500);
      const r = await page.evaluate(() => {
        const el = document.querySelector('[class*="_side_"]');
        if (!el) return null;
        const was = { l: el.scrollLeft, t: el.scrollTop };
        el.scrollLeft = 9999; el.scrollTop = 99999;
        const x = el.scrollLeft, y = el.scrollTop;
        // pushed all the way down, how much nothing is there between the last thing in it and its lower edge
        let last = 0; for (const c of el.children) last = Math.max(last, c.getBoundingClientRect().bottom);
        const empty = Math.round(el.getBoundingClientRect().bottom - last);
        el.scrollLeft = was.l; el.scrollTop = was.t;
        return { sideways: x, down: y, empty, scrolls: getComputedStyle(el).overflowY === 'auto' };
      });
      if (!r) { bad++; console.log(`${size.join('x')} ${p}: NO PANEL CAME`); continue; }
      seen.push(p);
      if (r.sideways > 1) { bad++; console.log(`${size.join('x')} ${p}: CAN BE MOVED ${r.sideways} SIDEWAYS`); }
      if (r.down > 1 && (!r.scrolls || r.empty > 12)) { bad++; console.log(`${size.join('x')} ${p}: CAN BE MOVED ${r.down} DOWN${r.scrolls ? `, WITH ${r.empty} OF NOTHING UNDER ITS LAST LINE` : ', AND IS NOT A PANEL THAT SCROLLS'}`); }
    }
    console.log(`${size.join('x')}: ${seen.length} side panels opened and pushed right and down`);
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'EVERY SIDE PANEL HOLDS WHAT IT SHOWS AND NO MORE' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
