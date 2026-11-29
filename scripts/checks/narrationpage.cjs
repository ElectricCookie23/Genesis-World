// The narration line and an open panel on a computer: with a line of narration showing, each panel is opened in turn
// at the given screen size, and the narration must either be hidden or lie wholly to the left of the panel (it is
// moved over and narrowed to fit the room beside the panel, and left out only when there is too little). Also
// follows one panel for a few seconds after it opens to see that it comes to rest inside the screen.
// Usage: node narrationpage.cjs <out dir> [width height, default 1280 720]
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2], size = [Number(process.argv[3] || 1280), Number(process.argv[4] || 720)];
  const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', size);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate(() => { const g = __genesis; g.update({ hintStep: 9, panel: 'none' }); g.setSpeed(0); });
  await h.page.waitForTimeout(2000);
  const line = 'A line of narration long enough to fill its whole width on any screen, so that where it ends is where the widest line would end, and then a little more to be sure of it.';
  const look = () => h.page.evaluate(() => {
    const told = [...document.querySelectorAll('[class*="narration"]')].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2)[0];
    const head = [...document.querySelectorAll('h2')].filter((x) => x.getBoundingClientRect().height > 0).pop();
    let panel = null;
    for (let p = head; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.position === 'absolute' || cs.position === 'fixed') { panel = p.getBoundingClientRect(); break; } }
    return { told: told ? [Math.round(told.left), Math.round(told.right)] : null, panel: panel ? [Math.round(panel.left), Math.round(panel.right)] : null };
  });
  let bad = 0, shown = 0;
  for (const panel of ['none', 'chronicle', 'tree', 'guide', 'peoples', 'archive', 'ground', 'goals', 'system', 'map', 'settings', 'tools', 'help', 'graphs', 'microscope']) {
    await h.page.evaluate(({ p, line }) => __genesis.update({ panel: p, chronicleLine: line }), { p: panel, line });
    await h.page.mouse.move(200, 300);
    await h.page.waitForTimeout(2500);
    const m = await look();
    const across = m.told && m.panel && m.told[0] < m.panel[1] && m.told[1] > m.panel[0];
    if (across) bad++;
    if (m.told) shown++;
    console.log(panel.padEnd(12), 'narration', m.told ? m.told.join('..') : 'hidden', '| panel', m.panel ? m.panel.join('..') : 'none', across ? 'THE NARRATION LIES ACROSS THE PANEL' : '');
    if (panel === 'none' || panel === 'peoples') await h.page.screenshot({ path: `${out}/narration-${size[0]}-${panel}.png`, timeout: 120000 }).catch((e) => console.log('shot failed', String(e).slice(0, 60)));
  }
  // one panel followed as it slides in
  await h.page.evaluate(() => __genesis.update({ panel: 'none' }));
  await h.page.waitForTimeout(1000);
  await h.page.evaluate(() => __genesis.update({ panel: 'goals' }));
  const rest = [];
  for (let i = 0; i < 6; i++) { await h.page.waitForTimeout(1000); rest.push((await look()).panel?.[1]); }
  console.log('the goals panel\'s right edge, second by second:', rest.join(' '), '(the screen is', size[0], 'wide)');
  console.log(bad === 0 && shown > 0 ? 'THE NARRATION KEEPS CLEAR OF EVERY PANEL' : 'NOT AS EXPECTED', `(shown with ${shown} of 15)`);
  console.log([...new Set(h.log)].filter((x) => !x.includes('ReadPixels')).slice(0, 8).join('\n') || 'console clean');
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
