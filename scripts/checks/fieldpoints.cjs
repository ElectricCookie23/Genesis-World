// Everything the mission's fieldwork sends the player to, found and pressed, at five screen sizes. Each chapter of
// Game mode has three tasks ("click Animals in the strip along the top", "open More"), each with a "Show me" that
// rings the place; fast time stays locked until the three are done, so a place that cannot be reached holds the
// chapter for ever. For each task: "Show me" is asked for; the thing it names is on the page, wholly on the screen
// and on top; the ring is drawn round it; and for a figure or a tab a real press of it does what the task waits
// for (the figure's card opens, the panel or the list opens). A figure the world does not have yet (settlements
// before there are any, warming before there are engines) is said and passed over: run with ERA=9 for a world
// that has them (skipped to in Experiment mode first).
// Usage: node fieldpoints.cjs <out dir>      (SIZES=390x844,1280x720; ERA=9)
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
      for (;;) { await h.page.waitForTimeout(8000); const s = await h.page.evaluate(() => { const s = __genesis.state.stats; return s ? { top: s.topEra ?? -1, skip: s.skipTo ?? null } : null; }); if ((s && s.skip === null) || Date.now() - t0 > 40 * 60000) { console.log(`${size.join('x')} skipped to age ${s ? s.top : '?'}`); break; } }
    }
    // (the mission is begun, as a player begins it from its first card: until then the page puts that card back
    // up with every reading of the world, over everything)
    await h.page.evaluate(() => { const g = __genesis; g.actions.setMode('play'); g.setSpeed(0); });
    await h.page.waitForTimeout(1500);
    // (and in a world skipped far ahead the mission finds chapter after chapter already won and puts up a card for
    // each: they are answered, as a player would, until none comes; then time is stopped)
    // (the same again before each task: the presses of this check do the fieldwork, a chapter closes, and the next
    // one's first card rightly comes up over everything)
    const settle = async (need) => {
      for (let round = 0, quiet = 0; round < 60 && quiet < need; round++) {
        const had = await h.page.evaluate(() => { const g = __genesis, s = g.state, a = g.actions; const c = s.campaignCard; if (c === 'brief') a.campaignBegin(); else if (c === 'done' || c === 'end' || c === 'fail') a.campaignNext(); else if (s.quiz || s.stuck) a.campaignDismiss(); else if (s.crisis) g.update({ crisis: null }); else { if (s.speedIndex !== 0) g.setSpeed(0); return false; } return true; });
        quiet = had ? 0 : quiet + 1;
        await h.page.waitForTimeout(300);
      }
    };
    await settle(4);
    const tasks = await h.page.evaluate(() => { const b = __genesis.bank; return b && b.FIELDWORK ? Object.entries(b.FIELDWORK).flatMap(([ch, list]) => list.map((t) => ({ ch, id: t.id, title: t.title, sel: t.point, say: t.pointSay }))) : null; });
    if (!tasks) { console.log(size.join('x'), 'THE PAGE DOES NOT HAND OVER ITS FIELDWORK'); bad++; await h.browser.close(); continue; }
    let wrong = 0, passed = 0, absent = [];
    for (const t of tasks) {
      // (a field question or a crisis may come up at that very moment, as it does for a player: it is answered and
      // the place is looked at again)
      let m = null;
      for (let tries = 0; tries < 4; tries++) {
        await settle(2);
        await h.page.evaluate((t) => { const g = __genesis; g.update({ panel: 'none', figure: null, whyEvent: -1, pointAt: { sel: t.sel, say: t.say } }); }, t);
        await h.page.waitForTimeout(900);
        m = await h.page.evaluate((sel) => {
          // (the ring pulses, a twentieth larger and back: where it stands is read from its own style; it is held two
          // points inside the screen's edge, so round a thing at the edge it stands that much inside the thing)
          const g = __genesis, el = document.querySelector(sel), ring = document.querySelector('[class*="pointerRing"]'), say = document.querySelector('[class*="pointerSay"]');
          if (!el) return { there: false };
          const b = el.getBoundingClientRect(), big = b.width > innerWidth * 0.6;
          const top = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
          const rr = ring ? { left: parseFloat(ring.style.left), top: parseFloat(ring.style.top), width: parseFloat(ring.style.width), height: parseFloat(ring.style.height) } : null, sr = say ? say.getBoundingClientRect() : null;
          return { there: true, big, box: [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v)), W: innerWidth, H: innerHeight, onTop: !!top && (top === el || el.contains(top)), ring: !!rr && rr.width > 4, ringOn: !!rr && (big || (rr.left <= b.left + 3 && rr.top <= b.top + 3 && rr.left + rr.width >= b.right - 3 && rr.top + rr.height >= b.bottom - 3 && rr.width <= b.width + 14 && rr.height <= b.height + 14)), card: g.state.campaignCard || (g.state.quiz ? 'quiz' : g.state.crisis ? 'crisis' : g.state.stuck ? 'offer' : ''), sayOff: !!sr && (sr.left < 0 || sr.right > innerWidth + 1 || sr.top < 0 || sr.bottom > innerHeight + 1) };
        }, t.sel);
        if (!m.card) break;
      }
      const name = `${size.join('x')} ${t.ch}: "${t.title}" (${t.sel})`;
      if (!m.there) {
        // (settlements and warming are figures the world shows only once it has them)
        if (/data-fig="(towns|warming)"/.test(t.sel) && !era) { absent.push(t.id); continue; }
        wrong++; bad++; console.log(`   ${name}: WHAT IT POINTS AT IS NOT ON THE PAGE`); continue;
      }
      const faults = [];
      if (!m.big && (m.box[0] < -1 || m.box[1] < -1 || m.box[2] > m.W + 1 || m.box[3] > m.H + 1)) faults.push(`IT IS NOT WHOLLY ON THE SCREEN (${m.box.join(',')} on ${m.W}x${m.H})`);
      if (!m.big && !m.onTop) faults.push(`SOMETHING LIES ON IT${m.card ? ` (the mission's card "${m.card}")` : ''}`);
      if (!m.ring) faults.push('NO RING IS DRAWN'); else if (!m.ringOn) faults.push('THE RING IS NOT ROUND IT');
      if (m.sayOff) faults.push('THE WORD BESIDE THE RING RUNS OFF THE SCREEN');
      // a real press, where the thing is a figure or a tab
      if (!m.big && !faults.length) {
        await h.page.mouse.click((m.box[0] + m.box[2]) / 2, (m.box[1] + m.box[3]) / 2);
        await h.page.waitForTimeout(700);
        const did = await h.page.evaluate((sel) => { const s = __genesis.state, el = document.querySelector(sel); return { figure: s.figure ? s.figure.key : '', panel: s.panel, open: el ? el.getAttribute('aria-expanded') : null }; }, t.sel);
        const fig = /data-fig="([a-z]+)"/.exec(t.sel), rail = /data-rail="([a-z]+)"/.exec(t.sel);
        if (fig && did.figure !== fig[1]) faults.push(`A PRESS DID NOT OPEN ITS CARD (${JSON.stringify(did)})`);
        if (rail && did.panel !== rail[1] && did.open !== 'true') faults.push(`A PRESS OPENED NOTHING (${JSON.stringify(did)})`);
        // where the press opened a list and the task waits for a panel: one of the list's lines opens that panel
        // (on 2026-12-05 three tasks said "More › Map" and "More › Peoples", and the list had neither line)
        if (rail && did.open === 'true') {
          const lead = await h.page.evaluate(async ({ ch, id, sel }) => {
            const g = __genesis, t = g.bank.FIELDWORK[ch].find((x) => x.id === id), nap = (ms) => new Promise((r) => setTimeout(r, ms));
            const none = { panel: 'none', figure: '', whyType: '', tried: [], species: false, creature: false, sky: '', overlay: 'none' };
            const wanted = ['ages', 'chronicle', 'tree', 'help', 'tools', 'settings', 'guide', 'peoples', 'graphs', 'map', 'section', 'nation', 'notebook', 'goals', 'archive', 'system', 'ground'].filter((p) => t.check({ ...none, panel: p }));
            if (!wanted.length) return null;
            // (a country is opened by a click on its name on the map: the task points at the way to the map)
            const need = id === 'nations-one' ? ['map'] : wanted, lines = [];
            for (let k = 0; k < 12; k++) {
              const tab = document.querySelector(sel);
              if (tab.getAttribute('aria-expanded') !== 'true') { tab.click(); await nap(250); }
              const line = document.querySelectorAll('[role="menu"] [role="menuitem"]')[k];
              if (!line) break;
              lines.push((line.firstChild && line.firstChild.textContent) || '?');
              if (line.disabled) continue;
              line.click(); await nap(300);
              const got = g.state.panel; g.update({ panel: 'none' }); await nap(100);
              if (need.includes(got)) return { need, by: lines[lines.length - 1], lines };
            }
            return { need, by: '', lines };
          }, { ch: t.ch, id: t.id, sel: t.sel });
          if (lead && !lead.by) {
            // (the peoples have a line of their own only once there are settlements)
            if (t.id === 'city-peoples' && !era) { absent.push(t.id); passed--; }
            else faults.push(`NO LINE OF THE LIST OPENS THE PANEL IT WAITS FOR (${lead.need.join(' or ')}; the list has ${lead.lines.join(', ')})`);
          }
        }
        await h.page.keyboard.press('Escape').catch(() => {});
      }
      if (faults.length) { wrong++; bad++; console.log(`   ${name}: ${faults.join('; ')}`); if (out && wrong <= 5) { await h.page.evaluate((t) => __genesis.update({ panel: 'none', figure: null, pointAt: { sel: t.sel, say: t.say } }), t); await h.page.waitForTimeout(700); await h.page.screenshot({ path: `${out}/point-${size[0]}-${t.id}.png`, timeout: 120000 }).catch(() => {}); } }
      else passed++;
    }
    await h.page.evaluate(() => __genesis.update({ pointAt: null, panel: 'none', figure: null }));
    console.log(`${size.join('x').padEnd(9)} ${tasks.length} tasks: ${passed} found and pressed, ${wrong} wrong${absent.length ? `, ${absent.length} point at a thing this world does not have yet (${absent.join(', ')})` : ''}`);
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'EVERY PLACE THE FIELDWORK POINTS AT CAN BE REACHED' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
