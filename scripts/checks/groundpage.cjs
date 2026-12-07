// "On the ground": the panel of six views from one place (ui/ground.tsx), pressed through in a world with a long
// history. The world is skipped to an age (ERA, default 8), the panel is opened, and every view is reached by a
// real press on its tab:
//   1. Anchor: "drop it under the view" brings the history of the spot under the middle of the screen, its states
//      in the order of time, the last one "to now", with a picture; the dial goes to the first; "run it" goes
//      through them; an anchor at a town tells of what was built there;
//   2. Eyewitness: the great events are listed, "from the ground" brings someone who was there, what they say,
//      and the view goes to where they stood; "stand there again" does;
//   3. Museum: the greatest nation's museum, its rooms and what is shown in them; "translate" changes the cards'
//      first line; another nation chosen brings its museum, or the line that it keeps none;
//   4. Battlefield: a war of the record on the field: two hosts, their dots on the plan and inside it, the course
//      of the fight told to its end in a quarter of a minute; "again" plays it again;
//   5. Senses: an animal chosen, what it makes of the world is said, the line over the picture says whose eyes
//      these are, and "back to our own eyes" ends it;
//   6. Explore: "walk" puts the visitor on the ground (the panel goes, a line over the picture says how to stop),
//      "stop" ends it; "look up" shows the sky, "stop" ends it.
// In every view: nothing of it wider than the panel, no word "undefined" or "NaN" in what it says, nothing thrown.
// Usage: node groundpage.cjs <out dir> [size, default 1280x720]      (ERA=8; TOUCH=1 with 390x844 for a phone)
const { open } = require('./h.cjs');
const { kit } = require('./sidekit.cjs');
(async () => {
  const out = process.argv[2];
  const size = (process.argv[3] || '1280x720').split('x').map(Number);
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', size);
  const page = h.page;
  const { pause, until, press, judge, choose, dial } = kit(page, 'On the ground', wrong);
  await pause(6000);
  await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, Number(process.env.ERA || 8));
  const t0 = Date.now();
  for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('experiment'); g.update({ panel: 'none', uiHidden: false }); g.actions.goTo('space'); g.setSpeed(0); });
  await pause(8000);
  const w = await page.evaluate(() => { const s = __genesis.state; return { year: s.stats.simYear, began: s.stats.historyBegan, realms: s.realms.filter((r) => r.ended < 0).length, towns: s.settlements.filter((t) => t.ruined < 0).length, mobile: s.mobile }; });
  console.log(`a world at year ${Math.round(w.year).toLocaleString('en')}, its history begun in year ${Math.round(w.began).toLocaleString('en')}: ${w.realms} countries, ${w.towns} towns; the page ${size.join(' by ')}${w.mobile ? ', laid out as on a phone' : ''}`);
  if (w.began < 0 || w.realms < 2) wrong('THE WORLD HAS NO HISTORY TO STAND IN');
  // (a ship that came at the end of the skip waits for an answer in a card that may lie over an open sheet: let pass)
  const ship = await page.evaluate(() => { const g = __genesis; if (!g.state.visit) return ''; const t = g.state.visit.title; g.actions.answerVisit(''); return t; });
  if (ship) console.log(`(a ship was waiting for an answer, "${ship}": let pass)`);

  const state = (f, a) => page.evaluate(f, a);
  const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/ground-${size.join('x')}-${name}.png`, timeout: 120000 }).catch(() => {}); };
  const tab = async (name, id) => {
    const reopened = await page.evaluate(() => { if (__genesis.state.panel === 'ground') return false; __genesis.update({ panel: 'ground' }); return true; });
    await pause(reopened ? 3000 : 600);
    const p = await press(name);
    const on = await until((id) => __genesis.state.groundTab === id, 8000, id);
    if (!p.pressed || !on) wrong(`THE TAB "${name}" COULD NOT BE PRESSED (${p.why || 'pressed, and the view did not change'})`);
    if (!on) await page.evaluate((id) => __genesis.update({ panel: 'ground', groundTab: id }), id);
    await pause(1200);
  };
  const said = (re) => page.evaluate((src) => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'On the ground'); const m = p ? (p.innerText || '').match(new RegExp(src)) : null; return m ? m[0] : ''; }, re.source);

  await page.evaluate(() => __genesis.update({ panel: 'ground', groundTab: 'anchor', gAnchor: null }));
  await pause(4000);

  // ---- 1. the anchor
  const anchor = () => until(() => { const a = __genesis.state.gAnchor; return a ? { cell: a.cell, n: a.states.length, kinds: [...new Set(a.states.map((x) => x.kind))], order: a.states.every((x, i) => i === 0 || x.from >= a.states[i - 1].from - 1e-6), open: a.states.filter((x) => x.to < 0).length, lastOpen: a.states[a.states.length - 1].to < 0, first: a.states[0].label, last: a.states[a.states.length - 1].label, from: a.states[0].from } : null; }, 60000);
  await judge('the anchor, before');
  const d = await press('drop it under the view');
  const a1 = d.pressed ? await anchor() : null;
  if (!a1) { const note = await state(() => __genesis.state.notice || ''); wrong(`1. NO ANCHOR CAME DOWN (${d.why || `pressed${note ? `, the notice "${note}"` : ''}`})`); }
  else {
    await pause(800);
    const counter = () => said(/\d+ of \d+/);
    const c1 = await counter();
    console.log(`1. the anchor under the view: ${a1.n} states (${a1.kinds.join(', ')}), from year ${Math.round(a1.from).toLocaleString('en')} ("${a1.first}") to now ("${a1.last}"); shown "${c1}"`);
    if (!a1.order) wrong('THE STATES OF THE SPOT ARE NOT IN THE ORDER OF TIME');
    if (!a1.lastOpen || a1.open !== 1) wrong('THE SPOT HAS NOT ONE STATE THAT LASTS TO NOW, ITS LAST');
    if (c1 !== `${a1.n} of ${a1.n}`) wrong('THE ANCHOR DOES NOT OPEN ON THE PRESENT STATE');
    await judge('the anchor');
    if (a1.n > 1) {
      await dial(0); await pause(600);
      const c0 = await counter();
      if (c0 !== `1 of ${a1.n}`) wrong(`THE DIAL OF THE ANCHOR DOES NOT GO TO THE FIRST STATE ("${c0}")`);
    }
    // at a town: what was built there
    const town = await choose(0);
    const a2 = town ? await until((was) => { const a = __genesis.state.gAnchor; return a && a.cell !== was ? { cell: a.cell, n: a.states.length, kinds: [...new Set(a.states.map((x) => x.kind))], names: [...new Set(a.states.map((x) => x.name).filter(Boolean))], order: a.states.every((x, i) => i === 0 || x.from >= a.states[i - 1].from - 1e-6), owners: [...new Set(a.states.map((x) => x.ownerName).filter(Boolean))].length } : null; }, 60000, a1.cell) : null;
    if (!a2) wrong(`NO ANCHOR CAME DOWN AT A TOWN (${town ? town.name : 'no town in the list'})`);
    else {
      await pause(800);
      const built = a2.kinds.filter((k) => ['camp', 'village', 'town', 'city', 'great city', 'ruin'].includes(k));
      console.log(`   at ${town.name} (the first of ${town.of} towns offered): ${a2.n} states (${a2.kinds.join(', ')}), under ${a2.owners} owners in turn`);
      if (!built.length) wrong('THE ANCHOR AT A TOWN TELLS OF NOTHING BUILT THERE');
      if (!a2.order) wrong('THE STATES OF THE TOWN\'S SPOT ARE NOT IN THE ORDER OF TIME');
      const pic = await state(() => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'On the ground'); const svg = p ? p.querySelector('svg[role="img"]') : null; if (!svg) return null; const r = svg.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), things: svg.querySelectorAll('rect, path').length, label: svg.getAttribute('aria-label') }; });
      if (!pic || pic.w < 100 || pic.things < 3) wrong('THE PICTURE OF THE SPOT IS NOT DRAWN');
      // run it from the first
      await dial(0); await pause(400);
      const r = await press('run it');
      await pause(Math.min(20000, a2.n * 950 + 2500));
      const cEnd = await counter();
      console.log(`   "run it" pressed: after ${Math.round(Math.min(20000, a2.n * 950 + 2500) / 1000)} s at "${cEnd}"; the picture ${pic ? `${pic.w} by ${pic.h}, "${pic.label}"` : 'NOT THERE'}`);
      if (!r.pressed || /^1 of/.test(cEnd) && a2.n > 1) wrong(`"run it" DOES NOT RUN THE SPOT'S HISTORY (${r.why || cEnd})`);
      await judge('the anchor at a town');
      await shot('anchor');
    }
  }

  // ---- 2. the eyewitness
  await tab('Eyewitness', 'witness');
  const offered = await state(() => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'On the ground'); return p ? [...p.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === 'from the ground').length : 0; });
  await judge('the eyewitness, before');
  if (!offered) wrong('2. NO GREAT EVENT IS OFFERED TO BE SEEN FROM THE GROUND');
  else {
    const cam0 = await state(() => { const c = __genesis.scene.cam; return { lon: c.tLon ?? c.lon, lat: c.tLat ?? c.lat, dist: c.tDist ?? c.dist }; });
    const p = await press('from the ground', 0);
    const wit = p.pressed ? await until(() => { const s = __genesis.state, w = s.gWitness; return w && s.events[w.eventId] ? { title: s.events[w.eventId].title, who: w.who, kind: w.kind, km: w.km, line: w.line, ref: !!w.ref, cell: w.cell } : null; }, 60000) : null;
    if (!wit) wrong(`2. NOBODY WHO WAS THERE CAME (${p.why || 'pressed'})`);
    else {
      await pause(2500);
      const cam1 = await state(() => { const c = __genesis.scene.cam; return { lon: c.tLon ?? c.lon, lat: c.tLat ?? c.lat, dist: c.tDist ?? c.dist }; });
      const movedView = Math.abs(cam1.lon - cam0.lon) + Math.abs(cam1.lat - cam0.lat) + Math.abs(cam1.dist - cam0.dist) > 1e-4;
      console.log(`2. the eyewitness (${offered} events offered): "${wit.title}" as ${wit.kind === 'citizen' ? 'seen' : 'sensed'} by ${wit.who}, ${wit.km < 1 ? 'on the spot' : wit.km.toLocaleString('en') + ' km away'}: "${wit.line.slice(0, 90)}"; the view ${movedView ? `went down to the ground (${cam1.dist.toFixed(3)} from ${cam0.dist.toFixed(2)})` : 'DID NOT MOVE'}`);
      if (!wit.who || wit.line.length < 12) wrong('THE EYEWITNESS SAYS NOTHING');
      if (!movedView) wrong('THE VIEW DOES NOT GO TO WHERE THE EYEWITNESS STOOD');
      await judge('the eyewitness');
      await shot('witness');
      const again = await press('stand there again');
      const back = again.pressed ? await until(() => !!__genesis.state.gWitness, 30000) : null;
      if (!back) wrong(`"stand there again" BRINGS NOBODY (${again.why || 'pressed'})`);
    }
    await page.evaluate(() => __genesis.actions.goTo('space'));
    await pause(3000);
  }

  // ---- 3. the museum
  await tab('Museum', 'museum');
  const museum = (ms = 60000) => until(() => { const m = __genesis.state.gMuseum; return m ? { asked: m.asked, has: !!m.data, name: m.data ? m.data.name : '', rooms: m.data ? m.data.rooms.map((r) => `${r.title} (${r.exhibits.length})`) : [], shown: m.data ? m.data.rooms.reduce((n, r) => n + r.exhibits.length, 0) : 0, pictures: m.data ? m.data.rooms.reduce((n, r) => n + r.exhibits.filter((x) => x.painting || x.genes).length, 0) : 0, since: m.data ? m.data.since : 0 } : null; }, ms);
  let m1 = await museum();
  if (!m1) wrong('3. NO ANSWER CAME AT THE MUSEUM\'S DOOR');
  else {
    // (the greatest nation may keep none: then the first that keeps one is looked for among the next few)
    for (let k = 1; k < 8 && m1 && !m1.has; k++) { const c = await choose(k); if (!c) break; m1 = await until((id) => { const m = __genesis.state.gMuseum; return m && m.asked === id ? { asked: m.asked, has: !!m.data } : null; }, 30000, c.id); if (m1 && m1.has) m1 = await museum(); }
    if (!m1 || !m1.has) wrong('3. NONE OF THE EIGHT GREATEST NATIONS KEEPS A MUSEUM');
    else {
      await pause(1000);
      const cards = () => state(() => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'On the ground'); const ex = p ? [...p.querySelectorAll('[class*="_exhibit_"]')] : []; return { n: ex.length, first: ex.slice(0, 3).map((e) => { const s = e.querySelector('[class*="_sub_"]'); return s ? (s.textContent || '').trim() : ''; }), drawn: ex.filter((e) => e.querySelector('svg, canvas')).length, narrow: ex.filter((e) => { const d = e.lastElementChild; return d && d.getBoundingClientRect().width < 110; }).length }; });
      const c0 = await cards();
      console.log(`3. the museum "${m1.name}", open since year ${Math.round(m1.since).toLocaleString('en')}: rooms ${m1.rooms.join(', ')}; ${c0.n} things shown, ${c0.drawn} with a picture; a card begins "${(c0.first[0] || '').slice(0, 50)}"`);
      if (c0.n !== m1.shown || c0.n === 0) wrong('NOT EVERYTHING OF THE MUSEUM IS SHOWN');
      if (c0.drawn < m1.pictures) wrong(`${m1.pictures - c0.drawn} PICTURES OF THE MUSEUM ARE NOT DRAWN`);
      if (c0.narrow) wrong(`${c0.narrow} CARDS OF THE MUSEUM ARE SQUEEZED NARROWER THAN 110 BESIDE THEIR PICTURE`);
      const tr = await press('translate');
      await pause(700);
      const c1 = await cards();
      console.log(`   "translate" pressed: the card now begins "${(c1.first[0] || '').slice(0, 50)}"`);
      if (!tr.pressed || c1.first.join('|') === c0.first.join('|')) wrong(`"translate" DOES NOT CHANGE THE CARDS (${tr.why || 'pressed'})`);
      await judge('the museum');
      await shot('museum');
      const other = await choose('other');
      const m2 = other ? await until((id) => { const m = __genesis.state.gMuseum; return m && m.asked === id ? { has: !!m.data, name: m.data ? m.data.name : '' } : null; }, 60000, other.id) : null;
      await pause(600);
      const none = await said(/This nation keeps no museum/);
      console.log(`   another nation chosen (${other ? other.name : '?'}): ${m2 ? (m2.has ? `the museum "${m2.name}"` : none ? 'the line that it keeps none' : 'NOTHING SAID') : 'NO ANSWER'}`);
      if (!m2 || (!m2.has && !none)) wrong('ANOTHER NATION CHOSEN BRINGS NEITHER A MUSEUM NOR THE WORD THAT THERE IS NONE');
      await judge('the museum of another nation');
    }
  }

  // ---- 4. the battlefield
  await tab('Battlefield', 'battle');
  const wars = await state(() => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'On the ground'); return p ? [...p.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === 'on the field').length : 0; });
  await judge('the battlefield, before');
  if (!wars) wrong('4. NO WAR IS OFFERED TO BE SEEN ON THE FIELD');
  else {
    const p = await press('on the field', 0);
    const b = p.pressed ? await until(() => { const b = __genesis.state.gBattle; return b ? { title: b.title, a: b.attacker.name, am: b.attacker.men, d: b.defender.name, dm: b.defender.men, town: b.defender.town, phases: b.phases.length, result: b.result, campaign: b.campaign ? b.campaign.length : 0 } : null; }, 60000) : null;
    if (!b) wrong(`4. NO BATTLE CAME (${p.why || 'pressed'})`);
    else {
      await pause(1500);
      const field = () => state(() => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'On the ground'); const svg = p ? p.querySelector('svg[aria-label="The field"]') : null; if (!svg) return null; const dots = [...svg.querySelectorAll('circle')].map((c) => [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]); const t = svg.querySelector('text'); const tb = t ? t.getBBox() : null; return { dots: dots.length, outside: dots.filter(([x, y]) => x < 0 || x > 300 || y < 0 || y > 130).length, meanX: dots.reduce((s, d) => s + d[0], 0) / Math.max(1, dots.length), townOff: tb ? tb.x < -0.5 || tb.x + tb.width > 300.5 : false, town: t ? t.textContent : '', told: p.querySelectorAll('[class*="_goal_"] > [class*="_article_"]').length, end: /(fell|held)\./.test(p.innerText || '') }; });
      const f0 = await field();
      await shot('battle');
      await pause(17000);
      const f1 = await field();
      console.log(`4. the battlefield (${wars} wars offered): "${b.title}": ${b.a} with ${b.am.toLocaleString('en')} against ${b.d} with ${b.dm.toLocaleString('en')} at ${b.town}; ${f0 ? `${f0.dots} dots on the plan` : 'NO PLAN'}; the fight told in ${b.phases} parts, ${f1 ? f1.told : 0} of them after 17 s, ${f1 && f1.end ? `and its end said (${b.result})` : 'ITS END NOT SAID'}${b.campaign ? `; ${b.campaign} battles in this war` : ''}`);
      if (!f0 || f0.dots < 16) wrong('THE TWO HOSTS ARE NOT ON THE PLAN');
      if (f0 && (f0.outside || (f1 && f1.outside))) wrong('DOTS OF THE HOSTS LIE OUTSIDE THE PLAN');
      if (f0 && f0.townOff) wrong(`THE TOWN'S NAME RUNS OFF THE PLAN ("${f0.town}")`);
      if (!f1 || f1.told !== b.phases || !f1.end) wrong('THE FIGHT IS NOT TOLD TO ITS END IN A QUARTER OF A MINUTE');
      if (f0 && f1 && Math.abs(f0.meanX - f1.meanX) < 0.01 && f0.dots === f1.dots) console.log('   (the dots stand at the end where they stood at the start, taken together)');
      await judge('the battlefield');
      const ag = await press('again');
      const b2 = ag.pressed ? await until(() => !!__genesis.state.gBattle, 30000) : null;
      await pause(1500);
      const f2 = await field();
      if (!b2 || !f2) wrong(`"again" DOES NOT BRING THE BATTLE BACK (${ag.why || 'pressed'})`);
      else if (f2.end) console.log('   ("again": the fight is shown at its end still; it is the same battle, and the plan is not played twice)');
    }
  }

  // ---- 5. senses
  await tab('Senses', 'senses');
  await judge('senses, before');
  const sp = await choose(0);
  const see = sp ? await until((id) => { const v = __genesis.state.seeingAs; return v && v.species === id ? { mode: v.mode, acuity: v.acuity, colour: v.colour, night: v.night, field: v.field, text: v.text } : null; }, 20000, sp.id) : null;
  if (!see) wrong(`5. AN ANIMAL CHOSEN (${sp ? sp.name : 'none in the list'}) AND NOTHING CHANGED`);
  else {
    await pause(1500);
    const hud = () => state(() => { const el = document.querySelector('[class*="_hud_"]'); if (!el) return null; const r = el.getBoundingClientRect(); const b = el.querySelector('button'); const q = b ? b.getBoundingClientRect() : null; const top = q ? document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2) : null; return { says: (el.textContent || '').trim().slice(0, 80), inside: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1, canPress: !!b && (top === b || b.contains(top)), at: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }; });
    const hu = await hud();
    const bars = await state(() => { const p = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === 'On the ground'); return p ? p.querySelectorAll('[class*="_kv_"] [class*="_goalMeter_"]').length : 0; });
    console.log(`5. senses: as ${sp.name} (the first of ${sp.of}): finds its way by ${see.mode}, sharpness ${see.acuity.toFixed(2)}, colour ${see.colour.toFixed(2)}, in the dark ${see.night.toFixed(2)}, how far round ${see.field.toFixed(2)}: "${see.text.slice(0, 70)}"; ${bars} bars; over the picture "${hu ? hu.says : 'NOTHING'}"${hu ? ` at ${hu.at.join(', ')}` : ''}`);
    if (bars !== 4 || see.text.length < 20) wrong('WHAT THE ANIMAL MAKES OF THE WORLD IS NOT SAID IN FULL');
    if (!hu || !/Seeing as/.test(hu.says)) wrong('NO LINE OVER THE PICTURE SAYS WHOSE EYES THESE ARE');
    else if (!hu.inside) wrong('THE LINE OVER THE PICTURE IS NOT WHOLLY ON THE SCREEN');
    await judge('senses');
    await shot('senses');
    const back = await press('back to our own eyes');
    const ours = back.pressed ? await until(() => __genesis.state.seeingAs === null, 8000) : null;
    if (!ours) { wrong(`"back to our own eyes" DOES NOT END IT (${back.why || 'pressed'})`); await page.evaluate(() => __genesis.actions.seeAs(-1)); }
    await pause(600);
    if (await hud()) wrong('THE LINE OVER THE PICTURE STAYS AFTER THE ANIMAL\'S EYES ARE LEFT');
  }

  // ---- 6. explore
  await tab('Explore', 'explore');
  await judge('explore');
  const hudStop = async () => {
    for (let k = 0; k < 20; k++) {
      const at = await state(() => { const el = document.querySelector('[class*="_hud_"]'); const b = el ? el.querySelector('button') : null; if (!b) return null; const q = b.getBoundingClientRect(), x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2, top = document.elementFromPoint(x, y); return { x, y, onTop: top === b || b.contains(top), says: (el.textContent || '').trim().slice(0, 60), inside: q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight }; });
      if (at) return at; await pause(500);
    }
    return null;
  };
  const wk = await press('walk');
  const walking = wk.pressed ? await until(() => __genesis.state.walking === true, 10000) : null;
  if (!walking) wrong(`6. "walk" DOES NOT PUT THE VISITOR ON THE GROUND (${wk.why || 'pressed'})`);
  else {
    await pause(3000);
    // (on a computer walking takes the mouse, to look about with: a press then goes to the picture, whatever lies
    // under it, until Esc gives the mouse back, as the line over the picture says. The browser itself does that at
    // Esc and tells the page nothing; here it is done as the browser does it.)
    const taken = await state(() => !!document.pointerLockElement);
    if (taken) { await state(() => document.exitPointerLock()); await pause(800); }
    const st = await hudStop();
    const panel = await state(() => __genesis.state.panel);
    const still = await state(() => __genesis.state.walking);
    if (!still) wrong('GIVING THE MOUSE BACK ENDED THE WALK BY ITSELF');
    console.log(`   (the mouse was ${taken ? 'taken for looking about, and given back as Esc does' : 'not taken'})`);
    await shot('walk');
    if (!st || !st.onTop || !st.inside) wrong(`THE "stop" OF WALKING CANNOT BE PRESSED (${st ? (st.inside ? 'something lies on it' : 'it is off the screen') : 'it is not there'})`);
    else await page.mouse.click(st.x, st.y);
    const stopped = await until(() => __genesis.state.walking === false, 8000);
    console.log(`6. "walk" pressed: walking, the panel ${panel === 'none' ? 'gone' : 'STILL OPEN'}, over the picture "${st ? st.says : 'NOTHING'}"; "stop" pressed: ${stopped ? 'no longer walking' : 'STILL WALKING'}`);
    if (!stopped) { wrong('WALKING DOES NOT STOP'); await page.evaluate(() => __genesis.actions.setWalking(false)); }
  }
  await page.evaluate(() => { const g = __genesis; g.actions.goTo('space'); });
  await pause(3000);
  await tab('Explore', 'explore');
  const lk = await press('look up');
  const sky = lk.pressed ? await until(() => __genesis.state.skyView === true, 10000) : null;
  if (!sky) { const note = await state(() => __genesis.state.notice || ''); wrong(`"look up" DOES NOT SHOW THE SKY (${lk.why || `pressed${note ? `, the notice "${note}"` : ''}`})`); }
  else {
    await pause(4000);
    const labels = await state(() => document.querySelectorAll('[class*="_skyLabel_"]').length);
    const st = await hudStop();
    await shot('sky');
    // (the panel stays open beside the sky on a computer: its own button says "stop" too)
    const viaPanel = await press('stop');
    if (!viaPanel.pressed) { if (st && st.onTop) await page.mouse.click(st.x, st.y); else wrong('NO "stop" OF THE SKY CAN BE PRESSED'); }
    const down = await until(() => __genesis.state.skyView === false, 8000);
    console.log(`   "look up" pressed: the sky, ${labels} names on it, over the picture "${st ? st.says : 'NOTHING'}"; "stop" pressed (${viaPanel.pressed ? 'the panel\'s' : 'the line\'s'}): ${down ? 'the sky left' : 'STILL THE SKY'}`);
    if (!down) { wrong('THE SKY IS NOT LEFT'); await page.evaluate(() => __genesis.actions.setSkyView(false)); }
  }

  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 4).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'THE GROUND CAN BE STOOD ON IN ALL ITS SIX VIEWS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 800)); process.exit(1); });
