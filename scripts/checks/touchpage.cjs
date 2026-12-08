// Fingers on the planet (never tried before 2026-11-29: the checks had no touch screen). On a fresh world at the
// size of a phone, with a touch screen: one finger dragged turns the planet and does not zoom; two fingers moved
// apart zoom in, together zoom out, and neither turns the view; two fingers dragged together tilt it; a finger left
// after a pinch goes on turning the planet without a jump; a finger held still for most of a second opens the
// Experiments; a tap on a button of the time bar presses it; when walking, the pad pushed forward walks and let go
// stops; and through all of it the page itself neither scrolls nor zooms. Nothing in the console.
// Usage: node touchpage.cjs <out dir>
process.env.TOUCH = '1';
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2];
  const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', [390, 844]);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate(() => { const g = __genesis; g.update({ hintStep: 9, panel: 'none' }); g.setSpeed(0); });
  await h.page.waitForTimeout(1500);
  const cdp = await h.page.context().newCDPSession(h.page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, finger], id) => ({ x, y, id: finger ?? id, radiusX: 8, radiusY: 8, force: 1 })) });
  const pause = (ms) => h.page.waitForTimeout(ms);
  // (a gesture: every finger moves from its start to its end in twelve steps)
  const gesture = async (from, to, hold = 0) => {
    await send('touchStart', from);
    if (hold) await pause(hold);
    for (let i = 1; i <= 12; i++) { await send('touchMove', from.map((p, k) => [p[0] + (to[k][0] - p[0]) * i / 12, p[1] + (to[k][1] - p[1]) * i / 12])); await pause(30); }
    await send('touchEnd', []);
    await pause(900);
  };
  const cam = () => h.page.evaluate(() => { const c = __genesis.scene.cam; return { lon: c.tLon, lat: c.tLat, dist: c.tDist, heading: c.tHeading, tilt: c.tTilt, panel: __genesis.state.panel, scale: window.visualViewport ? window.visualViewport.scale : 1, scroll: window.scrollX + window.scrollY, mobile: __genesis.state.mobile }; });
  const results = [];
  const say = (name, ok, detail) => { results.push(ok); console.log((ok ? 'yes ' : 'NO  ') + name.padEnd(58), detail); };
  const f = (x) => x.toFixed(3);
  let a = await cam(), b;
  say('the page knows it is a phone', a.mobile === true, '');

  await gesture([[150, 420]], [[260, 420]]);
  b = await cam();
  say('one finger dragged sideways turns the planet', Math.abs(b.lon - a.lon) > 0.05, `longitude ${f(a.lon)} to ${f(b.lon)}`);
  say('  and does not zoom or tilt', Math.abs(b.dist - a.dist) < 1e-6 && Math.abs(b.tilt - a.tilt) < 1e-6, `distance ${f(a.dist)} to ${f(b.dist)}`);

  a = b;
  await gesture([[195, 380]], [[195, 470]]);
  b = await cam();
  say('one finger dragged down turns it north to south', Math.abs(b.lat - a.lat) > 0.05, `latitude ${f(a.lat)} to ${f(b.lat)}`);

  a = b;
  await gesture([[170, 420], [220, 420]], [[90, 420], [300, 420]]);
  b = await cam();
  say('two fingers moved apart zoom in', b.dist < a.dist * 0.75, `distance ${f(a.dist)} to ${f(b.dist)}`);
  say('  and do not turn the view', Math.abs(b.heading - a.heading) < 0.02 && Math.abs(b.tilt - a.tilt) < 0.02, `heading ${f(a.heading)} to ${f(b.heading)}, tilt ${f(a.tilt)} to ${f(b.tilt)}`);

  a = b;
  await gesture([[90, 420], [300, 420]], [[170, 420], [220, 420]]);
  b = await cam();
  say('two fingers moved together zoom out', b.dist > a.dist * 1.3, `distance ${f(a.dist)} to ${f(b.dist)}`);

  a = b;
  await gesture([[150, 380], [240, 380]], [[150, 470], [240, 470]]);
  b = await cam();
  say('two fingers dragged down together tilt the view', Math.abs(b.tilt - a.tilt) > 0.1, `tilt ${f(a.tilt)} to ${f(b.tilt)}`);
  say('  and do not zoom', Math.abs(b.dist - a.dist) < a.dist * 0.03, `distance ${f(a.dist)} to ${f(b.dist)}`);

  // a pinch, then one finger lifted and the other dragged on
  a = b;
  await send('touchStart', [[170, 420], [220, 420]]);
  for (let i = 1; i <= 8; i++) { await send('touchMove', [[170 - i * 5, 420], [220 + i * 5, 420]]); await pause(30); }
  const mid = await cam();
  // (an end names the fingers lifted: here the second, at 260; the first stays down at 130)
  await send('touchEnd', [[260, 420, 1]]);
  await pause(100);
  const lifted = await cam();
  for (let i = 1; i <= 8; i++) { await send('touchMove', [[130 + i * 6, 420, 0]]); await pause(30); }
  await send('touchEnd', [[178, 420, 0]]);
  await pause(900);
  b = await cam();
  say('lifting one finger of a pinch moves nothing', Math.abs(lifted.lon - mid.lon) < 1e-6 && Math.abs(lifted.dist - mid.dist) < 1e-6, `longitude ${f(mid.lon)} to ${f(lifted.lon)}`);
  say('  and the finger left goes on turning the planet, gently', Math.abs(b.lon - lifted.lon) > 0.005 && Math.abs(b.lon - lifted.lon) < 1.5 && Math.abs(b.dist - lifted.dist) < 1e-6, `longitude ${f(lifted.lon)} to ${f(b.lon)}`);
  say('  and no panel has opened by it', b.panel === 'none', b.panel);

  // a finger held still
  // (held until the panel opens, for eight seconds at most, not the six tenths it takes on a real screen: under the
  // software renderer a frame can last a second or two, a timer waits for the frame, and a finger lifted before the
  // timer fires has, rightly, not been held)
  await send('touchStart', [[195, 420]]);
  let heldFor = 0;
  for (; heldFor < 8000; heldFor += 400) { await pause(400); if ((await h.page.evaluate(() => __genesis.state.panel)) === 'tools') break; }
  await send('touchEnd', []);
  await pause(1200);
  console.log(`    (the Experiments opened after about ${((heldFor + 400) / 1000).toFixed(1)} s of holding)`);
  b = await cam();
  say('a finger held still opens the Experiments', b.panel === 'tools', b.panel);
  await h.page.screenshot({ path: `${out}/touch-held.png`, timeout: 120000 }).catch(() => {});
  await h.page.evaluate(() => __genesis.update({ panel: 'none' }));
  await pause(800);

  // a tap on a button of the time bar
  // (the "?" of December 2026 begins the tour, and the bar's own buttons are the tabs: a tap on "Tree" opens the tree.
  // The "?" is 28 points each way and answers to a touch nine points round it: tapped at its very corner, outside
  // what is drawn, it still begins the tour)
  const at = (text) => h.page.evaluate((t) => { const b = [...document.querySelectorAll('#ui button')].find((x) => (x.textContent || '').trim() === t); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height, r.left, r.top]; }, text);
  const tab = await at('Tree');
  if (tab) { await h.page.touchscreen.tap(tab[0], tab[1]); await pause(1500); }
  b = await cam();
  say('a tap on the tab "Tree" opens the tree', b.panel === 'tree', tab ? `${b.panel} (the tab is ${Math.round(tab[2])} by ${Math.round(tab[3])})` : 'no such button');
  await h.page.evaluate(() => __genesis.update({ panel: 'none' }));
  await pause(600);
  const help = await at('?');
  if (help) { await h.page.touchscreen.tap(help[4] - 5, help[5] - 5); await pause(1500); }
  const tour = await h.page.evaluate(() => __genesis.state.tour);
  say('a tap just outside the small "?" still begins the tour', tour >= 0, help ? `tour at step ${tour} (the button is ${Math.round(help[2])} by ${Math.round(help[3])})` : 'no such button');
  await h.page.evaluate(() => { __genesis.actions.endTour(); __genesis.update({ panel: 'none' }); __genesis.setSpeed(0); });

  // a sheet: a finger dragged up inside it scrolls what is in it and does not turn the planet under it; a tap on its cross closes it
  await h.page.evaluate(() => __genesis.update({ panel: 'settings' }));
  await pause(2500);
  // (the sheet rises into its place, and where the page draws a frame a second it is still on its way seconds
  // later: it is measured until two measurements running agree. Measured once, the finger was put down under
  // the screen's edge and the sheet "did not scroll".)
  const measureSheet = () => h.page.evaluate(() => { const els = [...document.querySelectorAll('[class*="scroll"]')].filter((x) => x.getBoundingClientRect().height > 50 && x.scrollHeight > x.clientHeight + 40); const el = els[0]; if (!el) return null; el.setAttribute('data-sheet', '1'); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.75, r.height, el.scrollHeight - el.clientHeight]; });
  let sheet = await measureSheet();
  for (let tries = 0; tries < 12 && sheet; tries++) { await pause(1200); const again = await measureSheet(); const same = !!again && Math.abs(again[1] - sheet[1]) < 1; sheet = again; if (same) break; }
  if (sheet) {
    a = await cam();
    await gesture([[sheet[0], sheet[1]]], [[sheet[0], sheet[1] - sheet[2] * 0.5]]);
    const top = await h.page.evaluate(() => document.querySelector('[data-sheet]').scrollTop);
    b = await cam();
    say('a finger dragged up inside a sheet scrolls it', top > 20, `scrolled ${Math.round(top)} of ${Math.round(sheet[3])}; under the finger ${await h.page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); let c = ''; for (let p = e, i = 0; p && i < 4; p = p.parentElement, i++) c += p.tagName.toLowerCase() + '.' + String(p.className).split(' ')[0].replace(/^_/, '').split('_')[0] + ' > '; return c; }, [sheet[0], sheet[1]])}`);
    // (to within a hundredth of a turn sideways: left alone for six seconds the view drifts slowly round the planet by
    // itself, and it has been left alone; a finger that turned the planet moved it fifty times as far)
    say('  and does not turn the planet under it', Math.abs(b.lon - a.lon) < 0.01 && Math.abs(b.lat - a.lat) < 1e-6 && Math.abs(b.dist - a.dist) < 1e-6, `longitude ${f(a.lon)} to ${f(b.lon)}`);
    const cross = await h.page.evaluate(() => { const c = [...document.querySelectorAll('button')].filter((x) => (x.textContent || '').trim() === '✕' && x.getBoundingClientRect().height > 0).pop(); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; });
    if (cross) { await h.page.touchscreen.tap(cross[0], cross[1]); await pause(1200); }
    b = await cam();
    say('a tap on its cross closes it', b.panel === 'none', cross ? `${b.panel} (the cross is ${Math.round(cross[2])} by ${Math.round(cross[3])})` : 'no cross');
  } else say('the settings sheet has something to scroll', false, 'nothing found');
  await h.page.evaluate(() => __genesis.update({ panel: 'none' }));
  await pause(600);

  // walking: the pad is the only way to walk on a phone
  await h.page.evaluate(() => __genesis.actions.setWalking(true));
  await pause(3000);
  const padAt = await h.page.evaluate(() => { const p = document.querySelector('[class*="pad"]'); if (!p) return null; const r = p.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.height]; });
  if (padAt) {
    const before = await cam();
    await send('touchStart', [[padAt[0], padAt[1]]]);
    for (let i = 1; i <= 6; i++) { await send('touchMove', [[padAt[0], padAt[1] - i * padAt[2] * 0.07]]); await pause(40); }
    await pause(2500);
    const walked = await cam();
    await send('touchEnd', [[padAt[0], padAt[1] - padAt[2] * 0.42, 0]]);
    await pause(1200);
    const let1 = await cam();
    await pause(1500);
    const let2 = await cam();
    const far = (p, q) => Math.hypot(p.lon - q.lon, p.lat - q.lat);
    say('the pad pushed forward walks', far(before, walked) > 1e-5, `moved ${far(before, walked).toExponential(2)} of a turn`);
    say('  and letting go of it stops', far(let1, let2) < far(before, walked) * 0.02, `then ${far(let1, let2).toExponential(2)}`);
    await h.page.screenshot({ path: `${out}/touch-walking.png`, timeout: 120000 }).catch(() => {});
  } else say('the pad is there when walking', false, 'no pad');
  await h.page.evaluate(() => __genesis.actions.setWalking(false));
  await pause(800);
  b = await cam();
  say('the page itself has not scrolled or zoomed', b.scale === 1 && b.scroll === 0, `scale ${b.scale}, scrolled ${b.scroll}`);
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  say('nothing in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
  console.log(results.every(Boolean) ? 'FINGERS WORK' : `${results.filter((x) => !x).length} THINGS DO NOT WORK`);
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
