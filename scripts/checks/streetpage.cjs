// Standing in a street (the owner's direction of 30 November: ground level made properly; the build session's part).
// A made-up town on a fresh world. From the low view over it, starting to walk should set the eye down on a street
// at eye height, not in a house; walking forward should move it and never into a building; scrolling out should
// lift it back to the low view and scrolling in past the nearest should set it down again; Escape should end the
// walk. Out on open land walking is the low view it always was. Takes pictures on the way; nothing in the console.
// Usage: node streetpage.cjs <out dir> [people, default 8000] [what the town knows 0..1.2, default 0.9]
const { open } = require('./h.cjs');
(async () => {
  const out = process.argv[2], pop = Number(process.argv[3] || 8000), tech = Number(process.argv[4] || 0.9);
  const h = await open('webgl', '&fresh&noadapt&dsize=128&esize=128&eiter=60', [900, 560]);
  await h.page.waitForTimeout(9000);
  await h.page.evaluate(({ pop, tech }) => {
    const g = __genesis, sc = g.scene, G = sc.vegetation.grid;
    g.update({ hintStep: 99, panel: 'none' }); g.setSpeed(0);
    const elev = sc.planet.elevation, sea = g.state.stats.seaLevel;
    let cell = -1;
    for (let i = 0; i < G.count && cell < 0; i += 13) if (elev[i] > sea + 0.2 && elev[i] < sea + 0.8 && Math.abs(G.lat[i]) < 0.5) cell = i;
    const st = { id: 9003, name: 'Test', cell, species: 0, pop, peak: pop, tech, founded: 0, lore: -1, eventId: -1, ruined: -1, nation: 1, farms: true };
    sc.setSettlements([st], []); g.state.settlements = [st];
    sc.daySpeed = 0; sc.dayAngle = G.lon[cell] - 0.5; sc.cam.autoOrbit = 0; sc.cam.setImmediate(G.lon[cell], G.lat[cell], 0.006);
    window.__town = [G.lon[cell], G.lat[cell]];
  }, { pop, tech });
  await h.page.waitForTimeout(8000);
  const st = () => h.page.evaluate(() => { const g = __genesis, c = g.scene.cam, t = g.scene.towns; const p = c.camera.position, r = p.length(); const f = c.focusDir(p.clone()); return { walking: !!g.state.walking, standing: c.standing, afoot: c.afoot, dist: c.dist, above: r - g.scene.surfaceRadius(p.x / r, p.y / r, p.z / r), lon: c.tLon, lat: c.tLat, town: t.townAt(f), inWall: t.solidAt(f, 0) }; });
  const results = [];
  const say = (name, ok, detail = '') => { results.push(ok); console.log((ok ? 'yes ' : 'NO  ') + name.padEnd(64), detail); };
  const settle = async (want) => { let s = await st(); for (let i = 0; i < 14 && Math.abs(s.afoot - want) > 0.03; i++) { await h.page.waitForTimeout(1500); s = await st(); } return s; };
  let a = await st();
  say('over the town the view is the low one, ten houses up', !a.standing && a.town === 9003 && a.above > 0.001, `height ${a.above.toExponential(2)}`);
  await h.page.screenshot({ path: `${out}/street-0-over.png`, timeout: 240000 }).catch(() => {});
  await h.page.evaluate(() => __genesis.actions.setWalking(true));
  a = await settle(1);
  say('starting to walk sets the eye down in the town', a.walking && a.standing && a.afoot > 0.97, `afoot ${a.afoot.toFixed(2)}`);
  say('  at eye height above the ground', Math.abs(a.above - 0.000126) < 0.00002, `height ${a.above.toExponential(2)}`);
  say('  on a street, not in a house', !a.inWall && a.town === 9003);
  await h.page.waitForTimeout(3000);
  await h.page.screenshot({ path: `${out}/street-1-down.png`, timeout: 240000 }).catch(() => {});
  // walking: many steps, and never into a wall
  let walls = 0, far = 0;
  const from = a;
  for (const [key, secs] of [['w', 5], ['d', 3], ['w', 5], ['a', 4], ['s', 2]]) {
    await h.page.keyboard.down(key); await h.page.waitForTimeout(secs * 1000); await h.page.keyboard.up(key);
    const s = await st(); if (s.inWall) walls++; far = Math.max(far, Math.hypot(s.lon - from.lon, s.lat - from.lat));
  }
  say('walking moves the eye along', far > 1e-5, `as far as ${far.toExponential(2)} from where it began`);
  say('  and never into a building', walls === 0, `${walls} of 5 stops inside one`);
  await h.page.screenshot({ path: `${out}/street-2-walked.png`, timeout: 240000 }).catch(() => {});
  // a drag turns the head and does not take hold of the ground
  const before = await h.page.evaluate(() => ({ h: __genesis.scene.cam.tHeading, lon: __genesis.scene.cam.tLon }));
  await h.page.mouse.move(450, 300); await h.page.mouse.down(); await h.page.mouse.move(560, 300, { steps: 6 }); await h.page.mouse.up();
  await h.page.waitForTimeout(2500);
  const turned = await h.page.evaluate(() => ({ h: __genesis.scene.cam.tHeading, lon: __genesis.scene.cam.tLon }));
  say('a drag turns the head', Math.abs(turned.h - before.h) > 0.2 && Math.abs(turned.lon - before.lon) < 1e-9, `heading ${before.h.toFixed(2)} to ${turned.h.toFixed(2)}`);
  await h.page.screenshot({ path: `${out}/street-3-turned.png`, timeout: 240000 }).catch(() => {});
  // out and in again by the wheel
  await h.page.mouse.move(450, 300); await h.page.mouse.wheel(0, 300);
  a = await settle(0);
  // (to the low view over the town, which since the ruler of December 2026 is 0.003 radii up, not 0.0045: well
  // above the 0.00076 the picture is drawn for when standing)
  say('scrolling out lifts the view out of the street', !a.standing && a.afoot < 0.03 && a.dist > 0.002, `distance ${a.dist.toExponential(2)}`);
  await h.page.mouse.wheel(0, -300); await h.page.waitForTimeout(600); await h.page.mouse.wheel(0, -300);
  a = await settle(1);
  say('scrolling in past the nearest sets it down again', a.standing && a.afoot > 0.97, `afoot ${a.afoot.toFixed(2)}`);
  await h.page.keyboard.press('Escape');
  a = await settle(0);
  say('Escape ends the walk', !a.walking && !a.standing, `afoot ${a.afoot.toFixed(2)}`);
  // open land: the low view, as before
  await h.page.evaluate(() => { const c = __genesis.scene.cam; c.setImmediate(window.__town[0] + 0.5, window.__town[1], 0.006); });
  await h.page.waitForTimeout(6000);
  await h.page.evaluate(() => __genesis.actions.setWalking(true));
  await h.page.waitForTimeout(5000);
  a = await st();
  say('away from any town, walking is the low view it always was', a.walking && !a.standing && a.town === -1, `height ${a.above.toExponential(2)}`);
  await h.page.keyboard.press('Escape');
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  say('nothing in the console', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.every(Boolean) ? 'A STREET CAN BE STOOD IN' : `${results.filter((x) => !x).length} THINGS DO NOT WORK`);
  await h.browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
