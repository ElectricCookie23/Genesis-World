// A flight asked for from a panel, on a phone. There a panel is a sheet over the lower part of the screen, and a
// flight ends with its place in the middle of the picture, which is under the sheet. A visitor who presses "fly
// there" must see the place: the sheet is put away (as the menu "Go to" has done since it was made), unless the
// press itself opened another card. In a world at the dawn of its history, as a phone (390 by 844), real taps:
//   1. Peoples, "fly there" on the foremost town;
//   2. the chain of causes of an event with a place, "show place";
//   3. a kind's card, "show where";
//   4. a kind's card, "go down to them";
//   5. the other way round: "its story" in Peoples opens the chain of causes and that card stays;
//   6. on a wide screen (1280 by 720) the panel stays where it is: the place is beside it.
// After each: has the view been sent somewhere, and what lies on the middle of the picture.
// Usage: node flightspage.cjs <out dir>   (MY=62)
const { open } = require('./h.cjs');
const { kit } = require('./sidekit.cjs');
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of [[390, 844], [1280, 720]]) {
    const tag = size.join('x'), phone = size[0] <= 720;
    // (the harness opens the page with a touch screen when TOUCH is set)
    if (phone) process.env.TOUCH = '1'; else delete process.env.TOUCH;
    const h = await open('webgl', Q, size);
    const page = h.page;
    const pause = (ms) => page.waitForTimeout(ms);
    const state = (f, a) => page.evaluate(f, a);
    const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/flights-${tag}-${name}.png`, timeout: 120000 }).catch(() => {}); };
    await pause(4000);
    await h.warp(Number(process.env.MY || 62));
    await state(() => { const g = __genesis; g.update({ uiHidden: false, panel: 'none', hintStep: 99 }); g.setSpeed(0); });
    await pause(3000);
    // where the view is sent, and what lies on the middle of the picture
    const view = () => state(() => {
      const g = __genesis, sc = g.scene, r = sc.canvas.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      const sheet = top && top.tagName !== 'CANVAS' ? top.closest('[class*="_side_"], [class*="_sideLeft_"], [class*="_card_"], [class*="_short_"]') : null;
      const h2 = sheet ? sheet.querySelector('h2') : null;
      return { aim: [...sc.cam.aim], on: !top || top.tagName === 'CANVAS' ? '' : sheet ? `the sheet "${h2 ? (h2.textContent || '').trim() : '?'}"` : (typeof top.className === 'string' ? top.className : top.tagName).slice(0, 40), panel: g.state.panel, species: g.state.selectedSpecies, why: g.state.whyEvent };
    });
    const away = () => state(() => { const g = __genesis, c = g.scene.cam; g.update({ panel: 'none', selectedSpecies: -1, whyEvent: -1, creature: null, skyThing: '' }); c.flyTo(c.lon + 1.3, 0.1, 1.8); });
    const moved = (a, b) => Math.abs(a.aim[0] - b.aim[0]) > 1e-3 || Math.abs(a.aim[1] - b.aim[1]) > 1e-3 || Math.abs(a.aim[2] - b.aim[2]) > 1e-3;
    const flight = async (n, name, setUp, heading, says, where) => {
      await away(); await pause(3500);
      await state(setUp); await pause(3000);
      const { press } = kit(page, heading, () => {});
      const before = await view();
      const p = await press(says, 0, true, where);
      if (!p.pressed) { console.log(`${tag} ${n}. ${name}: "${says}" is not there to press (${p.why}): the check cannot tell`); return null; }
      await pause(6000);
      const after = await view();
      await shot(`${n}`);
      const flew = moved(before, after);
      console.log(`${tag} ${n}. ${name}, "${says}" pressed: the view ${flew ? 'is sent to the place' : 'IS NOT SENT ANYWHERE'}; on the middle of the picture lies ${after.on || 'nothing: the place is seen'}${after.panel !== 'none' ? ` (the panel "${after.panel}" is open)` : ''}`);
      if (!flew) wrong(`${tag}: ${name}: "${says}" SENT THE VIEW NOWHERE`);
      if (after.on) wrong(`${tag}: ${name}: THE PLACE FLOWN TO LIES UNDER ${after.on}`);
      return after;
    };
    await flight(1, 'Peoples', () => __genesis.update({ panel: 'peoples' }), 'Peoples', 'fly there', 'panel');
    await flight(2, 'the chain of causes', () => { const g = __genesis; const e = [...g.state.events].reverse().find((e) => e && e.cellId >= 0 && e.importance >= 1); g.update({ whyEvent: e ? e.id : -1 }); }, 'Why did this happen?', 'show place', 'panel');
    const kind = () => { const g = __genesis; const sp = [...g.state.species.values()].filter((x) => x.extinctYear < 0 && x.land > 0.5).sort((a, b) => b.pop - a.pop)[0]; g.update({ selectedSpecies: sp.id, whyEvent: -1 }); };
    await flight(3, 'a kind\'s card', kind, '', 'show where', 'page');
    await flight(4, 'a kind\'s card', kind, '', 'go down to them', 'page');
    // ---- 5. a press that opens another card: that card stays
    {
      await away(); await pause(3000);
      await state(() => __genesis.update({ panel: 'peoples' })); await pause(3000);
      const { press } = kit(page, 'Peoples', () => {});
      const p = await press('its story', 0);
      await pause(3500);
      const v = await view();
      console.log(`${tag} 5. Peoples, "its story" pressed: ${!p.pressed ? 'not there to press (' + p.why + ')' : v.why >= 0 ? 'the chain of causes is open' : 'NO CHAIN OF CAUSES IS OPEN'}`);
      if (p.pressed && v.why < 0) wrong(`${tag}: "its story" OPENS NOTHING`);
    }
    // ---- 6. (on a wide screen the panel stands at the side and stays)
    if (!phone) { const v = await view(); void v; const p = await state(() => { const g = __genesis; g.update({ panel: 'peoples', whyEvent: -1 }); return true; }); void p; await pause(2500); const { press } = kit(page, 'Peoples', () => {}); const r = await press('fly there', 0); await pause(4000); const after = await view(); console.log(`${tag} 6. Peoples, "fly there" on a wide screen: the panel ${after.panel === 'peoples' ? 'stays' : 'IS PUT AWAY'}`); if (r.pressed && after.panel !== 'peoples') wrong(`${tag}: ON A WIDE SCREEN A FLIGHT PUTS THE PANEL AWAY`); }
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log(`   ${tag} console:`, errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'A PLACE FLOWN TO FROM A PANEL IS SEEN' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
