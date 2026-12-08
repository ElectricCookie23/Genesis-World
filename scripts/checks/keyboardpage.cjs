// The keyboard alone. On a fresh world: the arrow keys turn the planet and plus and minus come closer and draw back;
// Tab reaches a button and shows a ring round it, Enter presses it and takes the keyboard into the panel it opens,
// Escape closes the panel and gives the keyboard back to the button it was opened from; a button pressed with
// the mouse shows no ring and does not answer the next Enter; the space bar pauses and plays and presses nothing
// else; what is said on the screen is also in the one place a screen reader listens to; and the sign-only buttons
// have names. Nothing in the console.
// Usage: node keyboardpage.cjs <out dir>
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', [1280, 800]);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate(() => { __genesis.update({ hintStep: 9, panel: 'none' }); __genesis.setSpeed(0); });
  await h.page.mouse.move(400, 300); await h.page.waitForTimeout(1500);
  const st = () => h.page.evaluate(() => { const c = __genesis.scene.cam, a = document.activeElement; return { lon: c.tLon, lat: c.tLat, dist: c.tDist, panel: __genesis.state.panel, speed: __genesis.state.speedIndex, focus: a && a !== document.body ? (a.textContent || '').trim().slice(0, 16) || a.tagName : '', ring: a ? getComputedStyle(a).outlineStyle : '' }; });
  const results = [];
  const say = (name, ok, detail = '') => { results.push(ok); console.log((ok ? 'yes ' : 'NO  ') + name.padEnd(62), detail); };
  const key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await h.page.keyboard.press(k); await h.page.waitForTimeout(120); } await h.page.waitForTimeout(700); };
  let a = await st(), b;
  await key('ArrowRight', 3); b = await st();
  say('the right arrow turns the planet', Math.abs(b.lon - a.lon) > 0.05 && Math.abs(b.lat - a.lat) < 1e-6, `longitude ${a.lon.toFixed(3)} to ${b.lon.toFixed(3)}`);
  await key('ArrowLeft', 3); b = await st();
  // (to within a hundredth: left alone, the view drifts slowly round the planet by itself)
  say('  and the left arrow turns it back', Math.abs(b.lon - a.lon) < 0.01, `to ${b.lon.toFixed(3)}`);
  await key('ArrowDown', 2); b = await st();
  say('the down arrow turns it toward the south', Math.abs(b.lat - a.lat) > 0.03, `latitude ${a.lat.toFixed(3)} to ${b.lat.toFixed(3)}`);
  await key('ArrowUp', 2);
  a = await st(); await key('+', 6); b = await st();
  say('plus comes closer', b.dist < a.dist * 0.75, `distance ${a.dist.toFixed(2)} to ${b.dist.toFixed(2)}`);
  await key('-', 6); const c = await st();
  say('  and minus draws back', Math.abs(c.dist - a.dist) < a.dist * 0.01, `to ${c.dist.toFixed(2)}`);
  // a button pressed with the mouse
  const tree = await h.page.evaluate(() => { const x = [...document.querySelectorAll('#ui button')].find((q) => (q.textContent || '').trim() === 'Tree'); const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await h.page.mouse.click(tree[0], tree[1]); await h.page.waitForTimeout(1200); b = await st();
  say('a button pressed with the mouse opens its panel and shows no ring', b.panel === 'tree' && b.focus === '' , `${b.panel}, focus on "${b.focus}"`);
  await key('Enter'); b = await st();
  say('  and does not answer the next Enter', b.panel === 'tree', b.panel);
  await key('Space'); b = await st();
  say('the space bar starts time and presses nothing else', b.speed !== 0 && b.panel === 'tree', `speed ${b.speed}, ${b.panel}`);
  await key('Space'); b = await st();
  say('  and stops it again', b.speed === 0 && b.panel === 'tree', `speed ${b.speed}`);
  await key('Escape'); b = await st();
  say('Escape closes the panel', b.panel === 'none', b.panel);
  // the keyboard's own way to a button
  await key('Tab'); b = await st();
  say('Tab reaches a button and a ring is drawn round it', b.focus !== '' && b.ring === 'solid', `"${b.focus}", outline ${b.ring}`);
  const reached = b.focus;
  await key('Enter'); b = await st();
  // (since the interface of December 2026 the button Tab comes to first is "More", which opens a list and not a
  // panel: pressed, it says it is open; Tab goes into its list; Enter on what is there opens that panel; and from the
  // list Escape gives the keyboard back to the button)
  const listOpen = () => h.page.evaluate(() => { const el = document.activeElement, m = document.querySelector('[role="menu"]'); return { open: !!m, on: el ? (el.textContent || '').trim().slice(0, 16) : '', inList: !!(m && el && m.contains(el)), expanded: el ? el.getAttribute('aria-expanded') : null }; });
  let m = await listOpen();
  say('  and Enter presses it', b.panel !== 'none' || b.speed !== 0 || m.open, `${reached}: panel ${b.panel}, speed ${b.speed}, list ${m.open ? 'open' : 'not open'}`);
  if (m.open) {
    await key('Tab'); m = await listOpen();
    say('  Tab goes into the list it opened', m.inList, JSON.stringify(m));
    // (the arrow keys go through the list's lines and do not turn the planet meanwhile; Home and End go to its ends)
    const first = m.on, cam0 = await st();
    await key('ArrowDown'); const second = await listOpen();
    say('  the down arrow goes to the next line of the list', second.inList && second.on !== first, `"${first}" to "${second.on}"`);
    await key('ArrowUp'); let back = await listOpen();
    say('  and the up arrow back to the one before', back.inList && back.on === first, `"${back.on}"`);
    await key('End'); const last = await listOpen();
    await key('ArrowDown'); const round = await listOpen();
    say('  End goes to the last line, and the down arrow from there round to the first', last.inList && last.on !== first && last.on !== second.on && round.on === first, `last "${last.on}", then "${round.on}"`);
    await key('End'); await key('Home'); back = await listOpen();
    const cam1 = await st();
    say('  Home goes to the first; the planet has not turned meanwhile', back.on === first && Math.abs(cam1.lat - cam0.lat) < 1e-6 && Math.abs(cam1.lon - cam0.lon) < 0.01, `"${back.on}", latitude ${cam0.lat.toFixed(3)} to ${cam1.lat.toFixed(3)}`);
    await key('Escape'); m = await listOpen();
    say('  Escape closes the list and gives the keyboard back to its button', !m.open && m.on === reached, JSON.stringify(m));
    await key('Enter'); await key('Tab'); await key('Enter');
  }
  // the keyboard goes into the panel it opened
  const inside = () => h.page.evaluate(() => { const el = document.activeElement; return { panel: __genesis.state.panel, label: el ? el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 16) : '', inPanel: !!(el && el.closest('[class*="side"], [class*="card"]')), ring: el ? getComputedStyle(el).outlineStyle : '' }; });
  // (waited for, three seconds at most: it follows the press by a moment, and under the software renderer a moment is long)
  const arrive = async () => { let x = await inside(); for (let i = 0; i < 10 && x.label !== 'Close'; i++) { await h.page.waitForTimeout(300); x = await inside(); } return x; };
  let w = await arrive();
  say('  and the keyboard goes into the panel it opened', w.inPanel && w.label === 'Close' && w.ring === 'solid', JSON.stringify(w));
    await key('Escape');
  // (the settings are in the list under "More" now; the Chronicle has a button of its own and things in it to go on to)
  await h.page.evaluate(() => [...document.querySelectorAll('#ui button')].find((x) => (x.textContent || '').trim() === 'Chronicle').focus());
  await key('Enter'); w = await arrive();
  say('the same from the Chronicle button', w.inPanel && w.label === 'Close', JSON.stringify(w));
  await key('Tab'); w = await inside();
  say('  where the next Tab goes on inside the panel', w.inPanel && w.label !== 'Close', JSON.stringify(w));
  await h.page.screenshot({ path: `${out}/keyboard.png`, timeout: 120000 }).catch(() => {});
  await key('Escape');
  w = await inside();
  say('  and Escape closes it and gives the keyboard back to the button', w.panel === 'none' && w.label === 'Chronicle' && w.ring === 'solid', JSON.stringify(w));
  await h.page.evaluate(() => { __genesis.setSpeed(0); });
  // what a screen reader is given
  await h.page.evaluate(() => __genesis.update({ panel: 'none', chronicleLine: 'A line for the check to listen for.' }));
  await h.page.waitForTimeout(1200);
  const heard = await h.page.evaluate(() => { const el = document.querySelector('[aria-live="polite"]'); const r = el ? el.getBoundingClientRect() : null; return { text: el ? el.textContent : null, size: r ? [Math.round(r.width), Math.round(r.height)] : null }; });
  say('what is said on the screen is in the place a reader listens to', heard.text === 'A line for the check to listen for.' && heard.size && heard.size[0] <= 1, JSON.stringify(heard));
  await h.page.evaluate(() => __genesis.update({ notice: 'A notice for the check.' })); await h.page.waitForTimeout(900);
  const heard2 = await h.page.evaluate(() => document.querySelector('[aria-live="polite"]').textContent);
  say('  and a notice takes its place while it shows', heard2 === 'A notice for the check.', heard2);
  await h.page.evaluate(() => __genesis.update({ notice: '', chronicleLine: '' }));
  const names = await h.page.evaluate(() => { const bare = [...document.querySelectorAll('#ui button')].filter((x) => { const t = (x.textContent || '').trim(); return x.getBoundingClientRect().width > 0 && (t.length <= 2 || /^[^A-Za-z0-9]+$/.test(t)) && !x.getAttribute('aria-label'); }).map((x) => (x.textContent || '').trim() || x.title || '?'); return { bare, planet: document.getElementById('view').getAttribute('aria-label') || '' }; });
  say('every button that is only a sign has a name', names.bare.length === 0, names.bare.join(' ') || 'all named');
  say('the planet has a name', names.planet.length > 20, names.planet.slice(0, 50));
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  say('nothing in the console', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.every(Boolean) ? 'THE KEYBOARD WORKS' : `${results.filter((x) => !x).length} THINGS DO NOT WORK`);
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
