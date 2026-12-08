// "watch it grow": a town replayed from its first huts to what it is now (system E11; the button stands beside
// each town of the Peoples panel that is far enough on; `actions.timelapse` in main.ts, `Towns.timelapse` in
// render/gfx/buildings.ts). In a world skipped into its history (ERA, default 5), with real presses:
//   1. the Peoples panel lists towns, and the foremost of them has the button;
//   2. the view is taken down to that town and its buildings are counted as they stand;
//   3. "watch it grow" is pressed: the panel closes, the view is at the town, and within a few seconds the replay
//      runs: the town stands with a small part of its buildings, their number climbs, and after sixteen seconds
//      the replay is over and the town stands as before;
//   4. pressed for a second town while the first is replayed: the second is replayed, and at the end both stand whole;
//   5. the console is clean.
// A software renderer shows that the buildings are placed and how many, not how the replay looks.
// Usage: node lapsepage.cjs <out dir> [sizes, default 1280x720,390x844]   (TOUCH=1 for the second as a phone; ERA=5)
const { open } = require('./h.cjs');
const { kit } = require('./sidekit.cjs');
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of (process.argv[3] || '1280x720,390x844').split(',').map((x) => x.split('x').map(Number))) {
    const tag = size.join('x');
    const h = await open('webgl', Q, size);
    const page = h.page;
    const { pause, until, press, judge } = kit(page, 'Peoples', (w) => wrong(`${tag}: ${w}`));
    const state = (f, a) => page.evaluate(f, a);
    const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/lapse-${tag}-${name}.png`, timeout: 120000 }).catch(() => {}); };
    await pause(6000);
    await state((e) => { __genesis.update({ hintStep: 99 }); __genesis.actions.skipTo(e); }, Number(process.env.ERA || 5));
    const t0 = Date.now();
    for (;;) { await pause(8000); const st = await state(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
    await state(() => { const g = __genesis; g.setSpeed(0); g.actions.setSlowOnEvents(false); if (g.state.visit) g.actions.answerVisit(''); g.update({ uiHidden: false, panel: 'peoples', catastrophe: null, milestone: null }); g.scene.daySpeed = 0; });
    await pause(5000);

    // ---- 1. the panel and its foremost town
    // (the towns in the panel's own order: the furthest on first)
    const towns = await state(() => { const s = __genesis.state; return s.settlements.filter((x) => x.ruined < 0).sort((a, b) => b.tech * 10 + Math.log(b.pop + 1) - (a.tech * 10 + Math.log(a.pop + 1))).slice(0, 60).map((t) => ({ id: t.id, name: t.name, cell: t.cell, tech: t.tech, pop: t.pop })); });
    const can = towns.filter((t) => t.tech >= 0.3);
    const buttons = await state(() => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'Peoples'); return p ? [...p.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === 'watch it grow').length : -1; });
    await judge('the Peoples panel');
    console.log(`${tag} 1. year ${Math.round(await state(() => __genesis.state.stats.simYear)).toLocaleString('en')}: the panel lists ${towns.length} towns, ${can.length} of them far enough on to be replayed; "watch it grow" stands ${buttons} times`);
    if (buttons !== can.length) wrong(`${tag}: "watch it grow" STANDS ${buttons} TIMES FOR ${can.length} TOWNS FAR ENOUGH ON`);
    if (can.length < 2) { wrong(`${tag}: FEWER THAN TWO TOWNS CAN BE REPLAYED IN THIS WORLD: the check cannot go on`); await h.browser.close(); continue; }
    const [first, second] = can;

    // the buildings drawn (roads and boats aside), and the replay's state
    const drawn = () => state(() => { const g = __genesis, tw = g.scene.towns; let n = 0; const kinds = {}; for (const [k, s] of tw.slots) { if (k === 'road' || k === 'boat') continue; n += s.mesh.count; if (s.mesh.count) kinds[k] = s.mesh.count; } return { n, kinds: Object.keys(kinds).length, lapsing: tw.lapsing, panel: g.state.panel, dist: g.scene.cam.dist, at: performance.now() }; });
    const still = async () => { let last = null, same = 0; for (let k = 0; k < 60 && same < 3; k++) { const a = await state(() => { const c = __genesis.scene.cam; return [c.lon, c.lat, c.dist]; }); same = last && Math.abs(a[0] - last[0]) < 2e-5 && Math.abs(a[1] - last[1]) < 2e-5 && Math.abs(a[2] - last[2]) < 2e-4 ? same + 1 : 0; last = a; await pause(500); } };
    const over = (cell) => state((c) => { const sc = __genesis.scene, f = sc.cam.focusDir(new sc.cam.camera.position.constructor()), p = sc.grid.pos; return Math.acos(Math.max(-1, Math.min(1, f.x * p[c * 3] + f.y * p[c * 3 + 1] + f.z * p[c * 3 + 2]))) * 180 / Math.PI; }, cell);

    // ---- 2. the town as it stands
    await state((c) => __genesis.actions.flyToCell(c, 0.045), first.cell);
    await still(); await pause(5000);
    const whole = await drawn();
    await shot('2-whole');
    console.log(`${tag} 2. over ${first.name} (${Math.round(first.pop * 1000).toLocaleString('en')} people): ${whole.n} buildings of ${whole.kinds} kinds are drawn`);
    if (whole.n < 20) wrong(`${tag}: ONLY ${whole.n} BUILDINGS ARE DRAWN OVER THE FOREMOST TOWN`);
    // (the view is taken away again, so that the press has to bring it there)
    await state(() => { const c = __genesis.scene.cam; c.flyTo(c.lon + 0.6, c.lat * 0.5, 0.9); });
    await still();

    // ---- 3. the replay
    const replay = async (name, nth, town, seconds) => {
      await state(() => __genesis.update({ panel: 'peoples' }));
      await pause(2500);
      const p = await press('watch it grow', nth);
      if (!p.pressed) { wrong(`${tag}: "watch it grow" CANNOT BE PRESSED FOR ${town.name}: ${p.why}`); return null; }
      // (every frame is written down inside the page: a look from outside takes seconds here while a town is redrawn
      // every frame, and a replay of sixteen seconds was seen three times)
      await state(() => {
        const g = __genesis, tw = g.scene.towns, log = (window.__lapse = []), start = performance.now();
        const tick = () => { if (window.__lapse !== log) return; let n = 0; for (const [k, s] of tw.slots) if (k !== 'road' && k !== 'boat') n += s.mesh.count; log.push({ t: (performance.now() - start) / 1000, n, lapsing: tw.lapsing, panel: g.state.panel, dist: g.scene.cam.dist }); requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      await pause(seconds * 1000);
      const looks = await state(() => { const l = window.__lapse; window.__lapse = null; return l; });
      const off = await over(town.cell);
      for (const d of looks) d.off = off;
      await shot(name);
      return looks;
    };
    // (what was drawn, at up to ten moments spread over the frames of the replay)
    const tell = (looks) => { const run = looks.filter((d) => d.lapsing); const step = Math.max(1, Math.ceil(run.length / 10)); return `${run.length} frames; ` + run.filter((_, i) => i % step === 0 || i === run.length - 1).map((d) => `${d.t.toFixed(1)}s ${d.n}`).join(', '); };
    let looks = await replay('3-replayed', 0, first, 26);
    if (looks) {
      const run = looks.filter((d) => d.lapsing), began = run[0], last = looks[looks.length - 1];
      const least = run.length ? Math.min(...run.map((d) => d.n)) : -1;
      const ended = looks.find((d) => !d.lapsing && d.t > (began ? began.t : 0) + 1);
      // (the first frame of a replay may still show the town whole: it is drawn anew in that frame or the next)
      let dips = 0; for (let i = 2; i < run.length; i++) if (run[i].n < run[i - 1].n * 0.9) dips++;
      const longest = run.length > 1 ? Math.max(...run.slice(1).map((d, i) => d.t - run[i].t)) : 0;
      console.log(`${tag} 3. "watch it grow" pressed for ${first.name}: the panel ${last.panel === 'none' ? 'closes' : 'STAYS (' + last.panel + ')'}; the view comes to ${last.off.toFixed(2)} degrees from the town, ${last.dist.toFixed(3)} from the ground; the replay ${began ? `runs from ${began.t.toFixed(1)}s` : 'NEVER RUNS'}${ended ? ` to ${ended.t.toFixed(1)}s` : ''}; buildings drawn: ${tell(looks)}`);
      if (last.panel !== 'none') wrong(`${tag}: THE PANEL STAYS OPEN OVER THE REPLAY`);
      if (!began) wrong(`${tag}: NO REPLAY RAN`);
      else {
        if (began.t > 6 + longest) wrong(`${tag}: THE REPLAY BEGAN ONLY ${began.t.toFixed(1)} SECONDS AFTER THE PRESS`);
        // (the count is of every building in the view, the neighbouring towns' too, which stand whole throughout: of
        // 965 in a phone's tall view 590 were the neighbours'. What the replay must show is a good part of them gone
        // at its beginning.)
        if (whole.n - least < Math.max(15, whole.n * 0.1)) wrong(`${tag}: THE REPLAY NEVER SHOWED THE TOWN SMALL (never fewer than ${least} of ${whole.n} buildings in the view)`);
        if (dips > 0) wrong(`${tag}: THE TOWN SHRANK ${dips} TIMES WHILE IT WAS REPLAYED`);
        if (!ended) wrong(`${tag}: THE REPLAY WAS NOT OVER ${last.t.toFixed(0)} SECONDS AFTER THE PRESS`);
        // (it ends by the clock on the wall, at the first frame after sixteen and a half seconds)
        else if (ended.t - began.t > 17.5 + longest) wrong(`${tag}: THE REPLAY TOOK ${(ended.t - began.t).toFixed(0)} SECONDS (sixteen are meant; its longest frame took ${longest.toFixed(1)})`);
      }
      if (last.off > 1.5 || last.dist > 0.08) wrong(`${tag}: THE VIEW IS NOT AT THE TOWN AFTER THE REPLAY (${last.off.toFixed(1)} degrees off, ${last.dist.toFixed(2)} from the ground)`);
      if (Math.abs(last.n - whole.n) > whole.n * 0.12) wrong(`${tag}: AFTER THE REPLAY ${last.n} BUILDINGS STAND WHERE ${whole.n} STOOD`);
    }

    // ---- 4. a second town while the first is replayed
    await state(() => { const c = __genesis.scene.cam; c.flyTo(c.lon + 0.6, c.lat * 0.5, 0.9); });
    await still();
    const a = await replay('4a', 0, first, 5);
    const b = await replay('4-second', 1, second, 26);
    if (a && b) {
      const id = await state(() => { const l = __genesis.scene.towns.lapse; return l ? l.id : -1; });
      const run = b.filter((d) => d.lapsing), last = b[b.length - 1];
      console.log(`${tag} 4. pressed for ${second.name} five seconds into the replay of ${first.name}: the view comes to ${last.off.toFixed(2)} degrees from ${second.name}; the replay ${run.length ? `runs to ${(b.find((d) => !d.lapsing && d.t > run[0].t + 1) || last).t.toFixed(1)}s` : 'NEVER RUNS'}; buildings drawn: ${tell(b)}`);
      if (!run.length) wrong(`${tag}: NO REPLAY RAN FOR THE SECOND TOWN`);
      if (last.lapsing || id >= 0) wrong(`${tag}: A REPLAY IS STILL RUNNING ${last.t.toFixed(0)} SECONDS AFTER THE SECOND PRESS`);
      if (last.off > 1.5) wrong(`${tag}: THE VIEW IS NOT AT THE SECOND TOWN (${last.off.toFixed(1)} degrees off)`);
      // the first town stands whole again
      await state((c) => __genesis.actions.flyToCell(c, 0.045), first.cell);
      await still(); await pause(5000);
      const again = await drawn();
      console.log(`${tag}    back over ${first.name}: ${again.n} buildings (${whole.n} before)`);
      if (Math.abs(again.n - whole.n) > whole.n * 0.12) wrong(`${tag}: AFTER BOTH REPLAYS ${again.n} BUILDINGS STAND OVER THE FIRST TOWN WHERE ${whole.n} STOOD`);
    }

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log(`   ${tag} console:`, errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'A TOWN\'S REPLAY HOLDS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
