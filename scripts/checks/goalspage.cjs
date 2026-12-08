// The goals, outside the mission: the small card "next goal" at the top left and the panel "Goals" it opens
// (ui/goals.tsx), in a world warped to the dawn of its history, where a warp stops (59.5 million years in the
// ready-made world since decision 311: the first towns stand, three goals are reached; at forty million none is
// yet, by forty-four the first animal has gone ashore), pressed through with real presses:
//   1. the card offers the nearest goal not yet reached; a press on it opens the panel;
//   2. the panel counts the goals reached in this world, and marks as many with a tick; every bar stands
//      between empty and full; a goal reached is said to be reached here, with its year;
//   3. "follow" on a goal not yet reached: the card now says "following" and names that goal, the button says
//      "following", and the choice is kept in the browser; pressed again, nothing is followed and the card goes;
//      "follow" on another brings it back;
//   4. "a hint" shows the hint under its goal, "hide the hint" takes it away;
//   5. "why did this happen?" on a goal reached closes the panel and opens the chain of causes of its event;
//   6. "start the list again": what holds in this world now is reached again at once and said in one notice, which
//      stays on the screen; what was reached only earlier is no longer counted;
//   7. the page put away and opened again: the world that was kept comes back with the same goals reached; the
//      same world opened from its beginning: nothing is reached here yet, what was reached is said to have been
//      reached in an earlier run, and the goal followed is still followed;
//   8. the ✕ of the card puts it away without opening the panel.
// Usage: node goalspage.cjs <out dir> [sizes, default 1280x720,390x844]   (TOUCH=1 for the second as a phone)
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
    const { pause, until, press, judge } = kit(page, 'Goals', (w) => wrong(`${tag}: ${w}`));
    const state = (f, a) => page.evaluate(f, a);
    const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/goals-${tag}-${name}.png`, timeout: 120000 }).catch(() => {}); };
    await pause(4000);
    await h.warp(Number(process.env.MY || 62));
    await state(() => { const g = __genesis; g.update({ uiHidden: false, panel: 'none' }); g.setSpeed(0); });
    await pause(3500);
    const goals = () => state(() => { const s = __genesis.state; return { n: s.goals.length, here: s.goals.filter((g) => g.here).map((g) => g.goal.id), reached: s.goals.filter((g) => g.reached).map((g) => g.goal.id), tracked: s.goalTracked, open: s.goals.filter((g) => !g.here).sort((a, b) => b.result.progress - a.result.progress).map((g) => ({ id: g.goal.id, title: g.goal.title, p: g.result.progress })), titles: Object.fromEntries(s.goals.map((g) => [g.goal.id, g.goal.title])), stored: (() => { try { return JSON.parse(localStorage.getItem('genesis:goals') || '{}'); } catch { return {}; } })() }; });
    const marker = () => state(() => { const el = document.querySelector('[class*="_goalMarker_"]'); if (!el) return null; const r = el.getBoundingClientRect(), x = el.querySelector('[class*="_goalHide_"]'), q = x ? x.getBoundingClientRect() : null; const spans = [...el.children].map((c) => (c.textContent || '').trim()); const top = document.elementFromPoint(r.left + 30, (r.top + r.bottom) / 2 + 6); return { kicker: spans[0].replace('✕', '').trim(), title: spans[1], note: spans[3] || '', at: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, x: r.left + 30, y: (r.top + r.bottom) / 2 + 6, onTop: !!top && el.contains(top), hide: q ? { x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2, w: Math.round(q.width), h: Math.round(q.height) } : null }; });

    // ---- 1. the card
    let g = await goals(), m = await marker();
    console.log(`${tag} 1. a world at year ${Math.round(await state(() => __genesis.state.stats.simYear)).toLocaleString('en')}: ${g.here.length} of ${g.n} goals reached here (${g.here.join(', ')}); the card: ${m ? `"${m.kicker}": "${m.title}", "${m.note}" at ${m.at.join(', ')}` : 'NOT THERE'}`);
    if (!m) wrong(`${tag}: NO CARD OF THE NEXT GOAL`);
    else {
      if (!m.inside) wrong(`${tag}: THE CARD OF THE NEXT GOAL IS NOT WHOLLY ON THE SCREEN`);
      if (g.tracked === '' && (m.kicker.toLowerCase() !== 'next goal' || !g.open.length || m.title.replace('✓ ', '') !== g.open[0].title)) wrong(`${tag}: THE CARD DOES NOT OFFER THE NEAREST GOAL NOT YET REACHED ("${g.open.length ? g.open[0].title : 'none'}")`);
      if (!m.onTop) wrong(`${tag}: THE CARD OF THE NEXT GOAL LIES UNDER SOMETHING`);
      await page.mouse.click(m.x, m.y);
      const opened = await until(() => __genesis.state.panel === 'goals', 8000);
      if (!opened) { wrong(`${tag}: A PRESS ON THE CARD DOES NOT OPEN THE GOALS`); await state(() => __genesis.update({ panel: 'goals' })); }
    }
    await pause(2500);

    // ---- 2. the panel
    const rows = () => state(() => {
      const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'Goals');
      if (!panel) return null;
      const rows = [...panel.querySelectorAll('[class*="_goal_"]')].filter((r) => r.querySelector('[class*="_goalTitle_"]'));
      const count = (panel.innerText || '').match(/(\d+) of (\d+) reached in this world(?: · (\d+) reached before)?/);
      return { count: count ? [Number(count[1]), Number(count[2]), Number(count[3] || 0)] : null, rows: rows.map((r) => { const b = r.querySelector('[class*="_goalTitle_"] b'), i = r.querySelector('[class*="_goalMeter_"] i'), mt = r.querySelector('[class*="_goalMeter_"]'); const subs = [...r.querySelectorAll('[class*="_sub_"]')].map((x) => (x.textContent || '').trim()); return { title: (b.textContent || '').trim(), tick: /^✓/.test((b.textContent || '').trim()), bar: i && mt ? i.getBoundingClientRect().width / Math.max(1, mt.getBoundingClientRect().width) : -1, follow: ([...r.querySelectorAll('button')].find((x) => /^follow/.test((x.textContent || '').trim())) || { textContent: '' }).textContent.trim(), note: subs[0] || '', hint: subs.length > 1 ? subs[subs.length - 1] : '', why: [...r.querySelectorAll('button')].some((x) => (x.textContent || '').trim() === 'why did this happen?') }; }) };
    });
    let r = await rows();
    if (!r || !r.count) wrong(`${tag}: 2. THE PANEL OF THE GOALS DOES NOT SAY HOW MANY ARE REACHED`);
    else {
      const ticks = r.rows.filter((x) => x.tick).length;
      const bars = r.rows.filter((x) => x.bar < -0.001 || x.bar > 1.001).length;
      const said = r.rows.filter((x) => x.tick && /reached here, /.test(x.note)).length;
      console.log(`${tag} 2. the panel: "${r.count[0]} of ${r.count[1]} reached in this world"${r.count[2] ? `, ${r.count[2]} before` : ''}; ${r.rows.length} goals listed, ${ticks} with a tick, ${said} of them said to be reached here with their year`);
      if (r.rows.length !== g.n || r.count[1] !== g.n) wrong(`${tag}: NOT EVERY GOAL IS LISTED`);
      if (ticks !== r.count[0] || ticks !== g.here.length) wrong(`${tag}: THE COUNT OF GOALS REACHED AND THE TICKS DO NOT AGREE`);
      if (bars) wrong(`${tag}: ${bars} BARS STAND BEYOND EMPTY OR FULL`);
      if (said !== ticks) wrong(`${tag}: ${ticks - said} GOALS REACHED HERE DO NOT SAY SO WITH THEIR YEAR`);
      if (r.rows.some((x) => x.tick && x.bar < 0.99)) wrong(`${tag}: A GOAL REACHED HAS A BAR NOT FULL`);
      await judge('the goals');
      await shot('panel');

      // ---- 3. follow
      const first = g.open[g.open.length > 1 ? 1 : 0], second = g.open[0];
      if (!first) console.log(`${tag}    (every goal is reached here: nothing to follow)`);
      else {
        const nth = r.rows.findIndex((x) => x.title === first.title);
        const p = await press('follow', r.rows.slice(0, nth).filter((x) => x.follow === 'follow').length);
        const on = p.pressed ? await until((id) => __genesis.state.goalTracked === id, 8000, first.id) : null;
        await pause(700);
        m = await marker(); g = await goals(); r = await rows();
        console.log(`${tag} 3. "follow" pressed on "${first.title}": ${on ? `followed; the card "${m ? m.kicker + '": "' + m.title : 'NOT THERE'}"; its button says "${r.rows[nth].follow}"; kept in the browser: "${g.stored.tracked}"` : `NOT FOLLOWED (${p.why || 'pressed'})`}`);
        if (!on) wrong(`${tag}: "follow" DOES NOT FOLLOW THE GOAL`);
        else {
          if (!m || m.kicker.toLowerCase() !== 'following' || m.title.replace('✓ ', '') !== first.title) wrong(`${tag}: THE CARD DOES NOT SHOW THE GOAL FOLLOWED`);
          if (r.rows[nth].follow !== 'following' || r.rows.filter((x) => x.follow === 'following').length !== 1) wrong(`${tag}: NOT EXACTLY THE GOAL FOLLOWED SAYS "following"`);
          if (g.stored.tracked !== first.id) wrong(`${tag}: THE GOAL FOLLOWED IS NOT KEPT IN THE BROWSER`);
          const off = await press('following');
          const none = off.pressed ? await until(() => __genesis.state.goalTracked === 'off', 8000) : null;
          await pause(700);
          m = await marker();
          console.log(`${tag}    pressed again: ${none ? 'nothing is followed' : `STILL FOLLOWED (${off.why || 'pressed'})`}; the card ${m ? 'IS STILL THERE' : 'is gone'}`);
          if (!none || m) wrong(`${tag}: "following" PRESSED DOES NOT LET THE GOAL GO AND PUT THE CARD AWAY`);
          if (second && second.id !== first.id) {
            r = await rows();
            const k = r.rows.findIndex((x) => x.title === second.title);
            const p2 = await press('follow', r.rows.slice(0, k).filter((x) => x.follow === 'follow').length);
            const on2 = p2.pressed ? await until((id) => __genesis.state.goalTracked === id, 8000, second.id) : null;
            await pause(700);
            m = await marker();
            if (!on2 || !m || m.title.replace('✓ ', '') !== second.title) wrong(`${tag}: "follow" ON ANOTHER GOAL DOES NOT BRING THE CARD BACK WITH IT (${p2.why || (m ? m.title : 'no card')})`);
            else console.log(`${tag}    "follow" on "${second.title}": the card is back with it`);
          }
        }
      }

      // ---- 4. a hint
      const hi = await press('a hint', 0);
      await pause(700);
      r = await rows();
      const shown = r.rows[0].hint && r.rows[0].hint !== r.rows[0].note ? r.rows[0].hint : '';
      const hd = await press('hide the hint', 0);
      await pause(700);
      const r2 = await rows();
      const hidden = !(r2.rows[0].hint && r2.rows[0].hint !== r2.rows[0].note);
      console.log(`${tag} 4. "a hint" on "${r.rows[0].title}": ${shown ? `"${shown.slice(0, 70)}"` : `NOTHING (${hi.why || 'pressed'})`}; "hide the hint": ${hidden ? 'gone' : `STILL THERE (${hd.why || 'pressed'})`}`);
      if (!shown || shown.length < 15) wrong(`${tag}: "a hint" SHOWS NO HINT`);
      if (!hidden) wrong(`${tag}: "hide the hint" DOES NOT HIDE IT`);
      await judge('the goals, a hint shown and hidden');

      // ---- 5. why
      const whys = r2.rows.filter((x) => x.why).length;
      if (!whys) console.log(`${tag} 5. (no goal reached here has an event behind it: "why did this happen?" is not offered)`);
      else {
        const wy = await press('why did this happen?', 0);
        const chain = wy.pressed ? await until(() => { const s = __genesis.state; return s.whyEvent >= 0 && s.panel === 'none' && s.events[s.whyEvent] ? s.events[s.whyEvent].title : null; }, 8000) : null;
        await pause(1500);
        const card = await state(() => { const el = [...document.querySelectorAll('[class*="_panel_"]')].find((p) => /Why/i.test((p.querySelector('h2, h3, b') || { textContent: '' }).textContent || '') || /why/i.test(p.className)); return el ? (el.innerText || '').replace(/\s+/g, ' ').slice(0, 80) : ''; });
        console.log(`${tag} 5. "why did this happen?" (offered on ${whys} goals): ${chain ? `the panel closes and the causes of "${chain}" open` : `NOTHING (${wy.why || 'pressed'})`}${card ? `: "${card}"` : ''}`);
        if (!chain) wrong(`${tag}: "why did this happen?" OPENS NO CHAIN OF CAUSES`);
        await state(() => __genesis.update({ whyEvent: -1, panel: 'goals' }));
        await pause(2500);
      }

      // ---- 6. start the list again
      g = await goals();
      const again = await press('start the list again');
      const note = again.pressed ? await until(() => { const n = __genesis.state.notice || ''; return /^Goal reached/.test(n) ? n : null; }, 8000) : null;
      await pause(500);
      const where = await state(() => { const el = document.querySelector('[class*="_notice_"]'); if (!el) return null; const q = el.getBoundingClientRect(); return { at: [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)], inside: q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight, lines: Math.round(q.height / parseFloat(getComputedStyle(el).lineHeight || '20')) }; });
      const g2 = await goals();
      console.log(`${tag} 6. "start the list again": ${again.pressed ? `the notice "${note ? note.slice(0, 110) : 'NONE'}"${where ? ` at ${where.at.join(', ')}` : ''}; reached here now ${g2.here.length} (were ${g.here.length}), reached at all ${g2.reached.length} (were ${g.reached.length})` : `COULD NOT BE PRESSED (${again.why})`}`);
      if (!again.pressed) wrong(`${tag}: "start the list again" CANNOT BE PRESSED`);
      else {
        if (g2.reached.length > g.reached.length) wrong(`${tag}: MORE GOALS ARE REACHED AFTER THE LIST IS BEGUN AGAIN THAN BEFORE`);
        if (g2.here.length && !note) wrong(`${tag}: GOALS ARE REACHED AGAIN AND NO NOTICE SAYS SO`);
        if (where && !where.inside) wrong(`${tag}: THE NOTICE OF THE GOALS REACHED IS NOT WHOLLY ON THE SCREEN`);
        if (g2.reached.some((id) => !g2.here.includes(id))) wrong(`${tag}: A GOAL NOT REACHED IN THIS WORLD IS STILL COUNTED AFTER THE LIST IS BEGUN AGAIN`);
      }
      await shot('again');
    }

    // ---- 7. the page opened again: first as a visitor comes back (the world that was kept is taken up), then on
    // the same world from its beginning (`&fresh`, as "begin again" opens it)
    const before = await goals();
    const yearWas = await state(() => __genesis.state.stats.simYear);
    await state(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await pause(6000);
    await h.go(Q);
    await pause(5000);
    let yearNow = -1;
    for (let k = 0; k < 30 && yearNow < yearWas - 1; k++) { await pause(1000); yearNow = await state(() => (__genesis.state.stats ? __genesis.state.stats.simYear : -1)); }
    await state(() => { const g = __genesis; g.update({ uiHidden: false, panel: 'goals' }); g.setSpeed(0); });
    await pause(3500);
    const kept = await goals();
    console.log(`${tag} 7. the page put away and opened again: the world ${yearNow >= yearWas - 1 ? 'kept, at year ' + Math.round(yearNow).toLocaleString('en') : 'NOT KEPT (year ' + Math.round(yearNow).toLocaleString('en') + ')'}; ${kept.here.length} reached here (were ${before.here.length}); followed: "${kept.tracked}" (was "${before.tracked}")`);
    // (the world runs on for some seconds after it is taken up, at the pace of history: it may reach more, not fewer)
    if (yearNow < yearWas - 1) wrong(`${tag}: THE WORLD THAT WAS PUT AWAY DID NOT COME BACK`);
    else if (before.here.some((id) => !kept.here.includes(id))) wrong(`${tag}: A GOAL REACHED HERE IS NO LONGER REACHED WHEN THE KEPT WORLD IS TAKEN UP AGAIN`);
    if (kept.tracked !== before.tracked) wrong(`${tag}: THE GOAL FOLLOWED IS NOT KEPT WHEN THE PAGE IS OPENED AGAIN`);
    await h.go(Q + '&fresh');
    await pause(5000);
    await state(() => { const g = __genesis; g.update({ uiHidden: false, panel: 'goals' }); g.setSpeed(0); });
    await pause(3500);
    const after = await goals();
    r = await rows();
    const earlier = r ? r.rows.filter((x) => /reached in an earlier run of this world/.test(x.note)).length : 0;
    console.log(`${tag}    the same world from its beginning (year ${Math.round(await state(() => __genesis.state.stats.simYear)).toLocaleString('en')}): ${after.here.length} reached here, ${after.reached.length} reached before (were ${kept.reached.length}), ${earlier} said to be "reached in an earlier run of this world"; followed: "${after.tracked}"${r && r.count ? `; the panel: "${r.count[0]} of ${r.count[1]} reached in this world · ${r.count[2]} reached before"` : ''}`);
    if (after.reached.join() !== kept.reached.join()) wrong(`${tag}: THE GOALS REACHED ARE NOT KEPT WHEN THE WORLD IS BEGUN AGAIN`);
    if (after.tracked !== before.tracked) wrong(`${tag}: THE GOAL FOLLOWED IS NOT KEPT WHEN THE WORLD IS BEGUN AGAIN`);
    if (after.here.length) wrong(`${tag}: GOALS ARE COUNTED AS REACHED HERE IN A WORLD AT ITS BEGINNING`);
    if (earlier !== after.reached.length) wrong(`${tag}: NOT EVERY GOAL REACHED BEFORE SAYS THAT IT WAS, IN AN EARLIER RUN`);
    if (r && r.rows.some((x) => x.tick)) wrong(`${tag}: A GOAL HAS A TICK IN A WORLD AT ITS BEGINNING`);
    if (r && r.count && (r.count[0] !== 0 || r.count[2] !== after.reached.length)) wrong(`${tag}: THE PANEL'S COUNT OF GOALS REACHED BEFORE IS NOT ${after.reached.length}`);
    await judge('the goals, the world begun again');
    await shot('begun-again');

    // ---- 8. the ✕ of the card
    await state(() => __genesis.update({ panel: 'none' }));
    await pause(2500);
    m = await marker();
    if (!m || !m.hide) wrong(`${tag}: 8. NO CARD WITH ITS ✕ AFTER THE PAGE IS OPENED AGAIN`);
    else {
      await page.mouse.click(m.hide.x, m.hide.y);
      await pause(1200);
      const gone = await marker(), st = await state(() => ({ panel: __genesis.state.panel, tracked: __genesis.state.goalTracked }));
      console.log(`${tag} 8. the ✕ of the card (${m.hide.w} by ${m.hide.h}) pressed: the card ${gone ? 'IS STILL THERE' : 'is gone'}, the panel ${st.panel === 'none' ? 'stays shut' : 'OPENED'}`);
      if (gone || st.panel !== 'none' || st.tracked !== 'off') wrong(`${tag}: THE ✕ OF THE CARD DOES NOT PUT IT AWAY, OR OPENS THE PANEL`);
    }

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE GOALS CAN BE READ, FOLLOWED, LET GO AND BEGUN AGAIN' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 800)); process.exit(1); });
