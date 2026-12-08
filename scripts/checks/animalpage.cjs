// One animal: a press on an animal in the picture opens its card (CreatureCard in ui/panels.tsx), and from the card
// it can be followed. In a world of fifty million years (animals on land since 43.9), close over the home of the
// most numerous kind on land, with real presses:
//   1. a press on an animal opens the card of an animal that stood within reach of the press; the card is on the
//      screen and says what it should (a name, what it is doing, its age, its length, how many of its kind, a family);
//   2. "follow (F)": the button now says "stop following", the camera comes down and keeps the animal near the
//      middle of the picture, where nothing of the interface lies on it (on a phone the card is then short);
//   3. the key F lets go and follows again; Escape lets go;
//   4. a sibling's name in the family opens that sibling's card;
//   5. "about the species" shows the kind's card in the animal's place, and closing that brings the animal's back;
//   6. two presses in quick succession on an animal follow it at once;
//   7. what puts the card away lets the animal go: the ✕, the tour (which must be free to move the camera), a
//      thing in the sky looked at, the film;
//   8. the card of an animal that is no longer there (the view has gone to the other side of the world): it must not
//      go on saying "stop following" after that is pressed.
// Usage: node animalpage.cjs <out dir> [sizes, default 1280x720,390x844]   (TOUCH=1 for the second as a phone; MY=50)
const { open } = require('./h.cjs');
const { kit } = require('./sidekit.cjs');
const Q = '&noadapt&dsize=96&esize=96&eiter=40';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of (process.argv[3] || '1280x720,390x844').split(',').map((x) => x.split('x').map(Number))) {
    const tag = size.join('x'), phone = size[0] < 700;
    const h = await open('webgl', Q, size);
    const page = h.page;
    const { pause, until, press } = kit(page, '', (w) => wrong(`${tag}: ${w}`));
    const state = (f, a) => page.evaluate(f, a);
    const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/animal-${tag}-${name}.png`, timeout: 120000 }).catch(() => {}); };
    await pause(4000);
    await h.warp(Number(process.env.MY || 50));
    const home = await state(() => {
      const g = __genesis; g.update({ uiHidden: false, panel: 'none', hintStep: 99 }); g.setSpeed(1);
      const sp = [...g.state.species.values()].filter((x) => x.extinctYear < 0 && x.land > 0.5).sort((a, b) => b.pop - a.pop)[0];
      if (!sp) return null;
      g.actions.flyToCell(sp.homeCell, 0.07);
      return { id: sp.id, name: sp.name, cell: sp.homeCell, pop: sp.pop };
    });
    if (!home) { wrong(`${tag}: NO ANIMAL LIVES ON LAND IN THIS WORLD: the check cannot go on`); await h.browser.close(); continue; }
    await until(() => { const sc = __genesis.scene; return sc.cam.dist < 0.09 && sc.creatures && sc.creatures.individuals.length > 0; }, 90000);
    await pause(6000);
    // the animals in the picture, with where each stands on the screen and whether the picture is what lies there
    const seen = () => state(() => {
      const sc = __genesis.scene, cam = sc.cam.camera, r = sc.canvas.getBoundingClientRect();
      cam.updateMatrixWorld();
      const eye = cam.position.clone().normalize();
      return sc.creatures.individuals.map((i) => {
        const v = i.pos.clone().project(cam);
        const x = r.left + (v.x * 0.5 + 0.5) * r.width, y = r.top + (-v.y * 0.5 + 0.5) * r.height;
        const top = x > 0 && y > 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
        return { key: i.key, species: i.species, x, y, front: v.z < 1 && i.pos.clone().normalize().dot(eye) > 0.2, free: !!top && top.tagName === 'CANVAS', young: !!i.parent };
      });
    });
    // one to press on: free of the interface, clear of where the card will stand, nearest the middle of what is left
    const choose = async (kind = -1) => {
      const all = await seen();
      const [cx, cy] = phone ? [size[0] / 2, size[1] * 0.22] : [size[0] * 0.64, size[1] * 0.5];
      const ok = all.filter((a) => a.front && a.free && (kind < 0 || a.species === kind) && (phone ? a.y < size[1] * 0.34 && a.y > 110 : a.x > 400 && a.y > 120 && a.y < size[1] - 150));
      ok.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
      return { one: ok[0] || null, all };
    };
    // (the view eases to where it was sent for seconds after it looks arrived, and a frame takes long here: an animal
    // chosen while it still moves is no longer under the press when the press comes)
    const still = async () => { let last = null, same = 0; for (let k = 0; k < 60 && same < 3; k++) { const a = await state(() => { const c = __genesis.scene.cam; return [c.lon, c.lat, c.dist]; }); same = last && Math.abs(a[0] - last[0]) < 2e-5 && Math.abs(a[1] - last[1]) < 2e-5 && Math.abs(a[2] - last[2]) < 2e-4 ? same + 1 : 0; last = a; await pause(500); } };
    // a press on an animal: tried again on another if the one aimed at had walked from under it
    const tapAnimal = async (twice = false) => {
      let pk = null;
      for (let k = 0; k < 4; k++) {
        await still();
        pk = await choose(); if (!pk.one) return pk;
        await tap(pk.one.x, pk.one.y, twice); await pause(2500);
        if (await state(() => !!__genesis.state.creature)) { pk.tries = k + 1; return pk; }
      }
      pk.tries = 4; return pk;
    };
    const tap = async (x, y, twice = false) => {
      // (two taps sent together, for the same reason as the two presses below)
      if (process.env.TOUCH) { if (twice) await Promise.all([page.touchscreen.tap(x, y), page.touchscreen.tap(x, y)]); else await page.touchscreen.tap(x, y); }
      // (two presses sent as one: sent one after the other, each waits for the page to answer, and a frame here
      // takes longer than the third of a second two presses may lie apart)
      else if (twice) await page.mouse.dblclick(x, y);
      else await page.mouse.click(x, y);
    };
    const card = () => state(() => {
      const g = __genesis, c = g.state.creature, sc = g.scene;
      const el = [...document.querySelectorAll('[class*="_card_"]')].find((e) => e.querySelector('h2'));
      const r = el ? el.getBoundingClientRect() : null;
      const text = el ? el.innerText || '' : '';
      const kv = {}; if (el) { const k = el.querySelector('[class*="_kv_"]'); if (k) { const ch = [...k.children]; for (let i = 0; i + 1 < ch.length; i += 2) kv[(ch[i].textContent || '').trim()] = (ch[i + 1].textContent || '').trim(); } }
      const strip = document.querySelector('[class*="_strip_"]');
      return {
        creature: c ? { key: c.key, species: c.species, name: c.name, following: !!c.following, action: c.action } : null,
        following: sc.following, dist: sc.cam.dist, selected: g.state.selectedSpecies, sky: g.state.skyThing, tour: g.state.tour,
        there: !!el, title: el ? (el.querySelector('h2').textContent || '').trim() : '',
        at: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null,
        inside: r ? r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 : false,
        kv, odd: [...new Set(text.match(/[^\n]{0,30}(undefined|NaN|\[object|Infinity|null\b)[^\n]{0,20}/g) || [])].slice(0, 3),
        family: el ? [...el.querySelectorAll('div')].filter((d) => d.children.length === 2 && /^(grandparents|parents|this one|siblings|young)$/.test((d.children[0].textContent || '').trim())).map((d) => (d.children[0].textContent || '').trim()) : [],
        outOfSight: /out of sight/.test(text),
        buttons: el ? [...el.querySelectorAll('button')].map((b) => (b.textContent || '').trim()) : [],
        kin: el ? [...el.querySelectorAll('div')].filter((d) => d.children.length === 2 && /^(siblings|young)$/.test((d.children[0].textContent || '').trim())).flatMap((d) => [...d.querySelectorAll('button')].map((b) => (b.textContent || '').trim())) : [],
        sideways: document.documentElement.scrollWidth - innerWidth,
      };
    });
    // (a card slides in, and under a software renderer that takes seconds: its place is judged once it stands still)
    const settled = async () => { let last = '', same = 0; for (let k = 0; k < 30 && same < 2; k++) { const c = await card(); const at = c.at ? c.at.join() : ''; same = at && at === last ? same + 1 : 0; last = at; await pause(500); } return card(); };
    // where the animal followed stands in the picture, as shares of its width and height from the middle
    const offMiddle = () => state(() => {
      const sc = __genesis.scene, ind = sc.creatures.byKey(sc.following ?? (__genesis.state.creature ? __genesis.state.creature.key : -1)); if (!ind) return null;
      const cam = sc.cam.camera; cam.updateMatrixWorld(); const v = ind.pos.clone().project(cam);
      // (and what lies on it there: the picture, or a part of the interface)
      const r = sc.canvas.getBoundingClientRect(), x = r.left + (v.x * 0.5 + 0.5) * r.width, y = r.top + (-v.y * 0.5 + 0.5) * r.height;
      const top = x > 0 && y > 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
      const under = !top || top.tagName === 'CANVAS' ? '' : ((top.closest('[class*="_card_"]') ? 'its own card' : '') || (typeof top.className === 'string' ? top.className : top.tagName)).slice(0, 40);
      return [v.x / 2, v.y / 2, under, Math.round(x), Math.round(y)];
    });
    const drop = () => state(() => { const g = __genesis; g.actions.followCreature(false); g.update({ creature: null, selectedSpecies: -1, skyThing: '', panel: 'none' }); });
    const back = async () => { await state((c) => { const g = __genesis; g.scene.follow(null); g.actions.flyToCell(c, 0.07); }, home.cell); await until((c) => { const sc = __genesis.scene, f = sc.cam.focusDir(new sc.cam.camera.position.constructor()), p = sc.grid.pos; return sc.cam.dist > 0.06 && sc.cam.dist < 0.09 && f.x * p[c * 3] + f.y * p[c * 3 + 1] + f.z * p[c * 3 + 2] > 0.9995 && sc.creatures.individuals.length > 0; }, 150000, home.cell); await pause(4000); };

    // ---- 1. a press on an animal
    await still();
    let pick = await choose();
    console.log(`${tag} 0. over the home of ${home.name} (${Math.round(home.pop).toLocaleString('en')} of them): ${pick.all.length} animals around the view, ${pick.all.filter((a) => a.front && a.free).length} of them in the picture and free of the interface`);
    if (!pick.one) { wrong(`${tag}: NO ANIMAL STANDS FREE IN THE PICTURE: the check cannot go on`); await shot('none'); await h.browser.close(); continue; }
    pick = await tapAnimal();
    let c = await settled();
    await shot('1-card');
    const near = c.creature ? (await seen()).find((a) => a.key === c.creature.key) : null;
    console.log(`${tag} 1. a press at ${Math.round(pick.one.x)}, ${Math.round(pick.one.y)}${pick.tries > 1 ? ` (the ${pick.tries}th press: the animals aimed at before had walked from under it)` : ''}: ${c.creature ? `the card of "${c.creature.name}", which stands ${near ? Math.round(Math.hypot(near.x - pick.one.x, near.y - pick.one.y)) : '?'} points from the press${c.creature.key === pick.one.key ? '' : ' (another than the one aimed at)'}` : 'NO CARD'}; the card at ${c.at ? c.at.join(', ') : '-'}; ${JSON.stringify(c.kv)}; family: ${c.family.join(', ') || 'none'}; buttons: ${c.buttons.join(' | ')}`);
    if (!c.creature || !c.there) { wrong(`${tag}: A PRESS ON AN ANIMAL OPENED NO CARD`); await h.browser.close(); continue; }
    if (near && Math.hypot(near.x - pick.one.x, near.y - pick.one.y) > 60) wrong(`${tag}: THE CARD IS OF AN ANIMAL ${Math.round(Math.hypot(near.x - pick.one.x, near.y - pick.one.y))} POINTS FROM THE PRESS`);
    if (c.title !== c.creature.name) wrong(`${tag}: THE CARD'S HEADING IS "${c.title}", THE ANIMAL IS "${c.creature.name}"`);
    if (!c.inside) wrong(`${tag}: THE CARD IS NOT WHOLLY ON THE SCREEN (${c.at.join(', ')})`);
    if (c.odd.length) wrong(`${tag}: THE CARD SAYS ${c.odd.map((x) => `"${x}"`).join(', ')}`);
    for (const k of ['doing', 'age', 'length', 'its kind']) if (!c.kv[k]) wrong(`${tag}: THE CARD SAYS NOTHING FOR "${k}"`);
    if (!c.family.includes('this one') || c.outOfSight) wrong(`${tag}: THE CARD HAS NO FAMILY FOR AN ANIMAL IN THE PICTURE`);
    if (c.sideways > 2) wrong(`${tag}: THE PAGE SCROLLS SIDEWAYS BY ${c.sideways}`);
    if (c.creature.following || c.following !== null) wrong(`${tag}: ONE PRESS ALREADY FOLLOWS THE ANIMAL`);

    // ---- 2. follow
    let p = await press('follow (F)', 0, true, 'page');
    if (!p.pressed) wrong(`${tag}: "follow (F)" CANNOT BE PRESSED: ${p.why}`);
    await pause(9000);
    c = await card();
    let off = await offMiddle();
    await shot('2-followed');
    console.log(`${tag} 2. "follow (F)" pressed: ${c.following === c.creature.key ? 'the camera follows it' : 'THE CAMERA FOLLOWS ' + c.following}, the card says "${c.buttons.find((b) => /follow/.test(b))}", the camera ${c.dist.toFixed(3)} from the ground, the animal ${off ? `${(off[0] * 100).toFixed(0)}% of the width and ${(off[1] * 100).toFixed(0)}% of the height from the middle` : 'NOT THERE'}`);
    if (c.following !== c.creature.key || !c.creature.following || !c.buttons.includes('stop following')) wrong(`${tag}: "follow (F)" DID NOT FOLLOW`);
    if (c.dist > 0.06) wrong(`${tag}: THE CAMERA DID NOT COME DOWN TO THE ANIMAL (${c.dist.toFixed(3)})`);
    if (!off || Math.abs(off[0]) > 0.3 || Math.abs(off[1]) > 0.35) wrong(`${tag}: THE ANIMAL FOLLOWED IS NOT NEAR THE MIDDLE OF THE PICTURE`);
    if (off && off[2]) wrong(`${tag}: THE ANIMAL FOLLOWED STANDS UNDER ${off[2] === 'its own card' ? 'ITS OWN CARD' : off[2]} (at ${off[3]}, ${off[4]}; the card at ${c.at ? c.at.join(', ') : '-'})`);

    // ---- 3. the keys
    if (!phone) {
      await page.keyboard.press('f'); await pause(1500);
      const a = await card();
      await page.keyboard.press('f'); await pause(1500);
      const b = await card();
      await page.keyboard.press('Escape'); await pause(1500);
      const e = await card();
      console.log(`${tag} 3. F: ${a.following === null && a.buttons.includes('follow (F)') ? 'let go' : 'NOT LET GO'}; F again: ${b.following === c.creature.key && b.buttons.includes('stop following') ? 'followed' : 'NOT FOLLOWED'}; Escape: ${e.following === null ? 'let go' : 'NOT LET GO'}, the card ${e.there ? 'stays' : 'is gone'} and says "${e.buttons.find((x) => /follow/.test(x)) || ''}"`);
      if (a.following !== null || !a.buttons.includes('follow (F)')) wrong(`${tag}: THE KEY F DID NOT LET THE ANIMAL GO`);
      if (b.following !== c.creature.key || !b.buttons.includes('stop following')) wrong(`${tag}: THE KEY F DID NOT FOLLOW THE ANIMAL AGAIN`);
      if (e.following !== null) wrong(`${tag}: ESCAPE DID NOT LET THE ANIMAL GO`);
      if (e.there && !e.buttons.includes('follow (F)')) wrong(`${tag}: AFTER ESCAPE THE CARD STILL SAYS "stop following"`);
    } else { await state(() => __genesis.actions.followCreature(false)); await pause(1000); }

    // ---- 4. a sibling
    c = await card();
    if (c.kin.length) {
      const first = c.creature.key, name = c.kin[0];
      p = await press(name, 0, true, 'page');
      await pause(2000);
      const s = await card();
      console.log(`${tag} 4. "${name}" in the family pressed: ${!p.pressed ? 'NOT PRESSED: ' + p.why : s.creature && s.creature.key !== first ? `the card of "${s.creature.name}"` : 'THE SAME CARD'}`);
      if (!p.pressed) wrong(`${tag}: A RELATIVE'S NAME CANNOT BE PRESSED: ${p.why}`);
      else if (!s.creature || s.creature.key === first || s.creature.name !== name) wrong(`${tag}: A PRESS ON THE RELATIVE "${name}" SHOWS "${s.creature ? s.creature.name : 'nothing'}"`);
      if (s.odd.length) wrong(`${tag}: THE RELATIVE'S CARD SAYS ${s.odd.map((x) => `"${x}"`).join(', ')}`);
    } else console.log(`${tag} 4. this animal has no relative in the picture to press on`);

    // ---- 5. about the species
    c = await card();
    p = await press('about the species', 0, true, 'page');
    await pause(3000);
    let s5 = await settled();
    await shot('5-species');
    const closed = await state(() => { const el = [...document.querySelectorAll('[class*="_card_"]')].find((e) => e.querySelector('h2')); const x = el ? el.querySelector('button[aria-label="Close"]') : null; if (!x) return null; const r = x.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
    if (closed) await tap(closed.x, closed.y);
    await pause(2000);
    const s5b = await card();
    console.log(`${tag} 5. "about the species": ${!p.pressed ? 'NOT PRESSED: ' + p.why : s5.selected === c.creature.species ? `the kind's card "${s5.title}"` : 'NO CARD OF THE KIND'}; closed: ${s5b.selected < 0 && s5b.creature && s5b.title === s5b.creature.name ? `the animal's card "${s5b.title}" is back` : s5b.there ? `the card "${s5b.title}"` : 'no card'}`);
    if (!p.pressed || s5.selected !== c.creature.species) wrong(`${tag}: "about the species" DID NOT SHOW THE KIND`);
    if (s5.odd.length) wrong(`${tag}: THE KIND'S CARD SAYS ${s5.odd.map((x) => `"${x}"`).join(', ')}`);
    if (s5.at && !s5.inside) wrong(`${tag}: THE KIND'S CARD IS NOT WHOLLY ON THE SCREEN (${s5.at.join(', ')})`);

    // ---- 6. two presses in quick succession
    await drop(); await back();
    await state(() => { window.__ups = []; window.addEventListener('pointerup', () => window.__ups.push(performance.now()), true); });
    pick = await tapAnimal(true);
    if (pick.one) {
      await pause(6000);
      const d = await card(); off = await offMiddle();
      await shot('6-twice');
      console.log(`${tag} 6. two quick presses at ${Math.round(pick.one.x)}, ${Math.round(pick.one.y)}: ${d.creature ? `the card of "${d.creature.name}", ${d.following === d.creature.key ? 'followed' : 'NOT FOLLOWED'}, the card says "${d.buttons.find((b) => /follow/.test(b)) || ''}"` : 'NO CARD'}${off ? `; ${(off[0] * 100).toFixed(0)}% and ${(off[1] * 100).toFixed(0)}% from the middle` : ''}`);
      // (were they quick? the page takes two presses for one double press when they lie under 350 thousandths apart)
      const gap = await state(() => { const u = window.__ups || []; return u.length >= 2 ? u[u.length - 1] - u[u.length - 2] : -1; });
      if (!d.creature) wrong(`${tag}: TWO QUICK PRESSES ON AN ANIMAL OPENED NO CARD`);
      else if (gap < 0 || gap >= 350) console.log(`${tag}    (the two presses reached the page ${Math.round(gap)} thousandths apart, too slow to count as one double press: the check cannot tell)`);
      else if (d.following !== d.creature.key || !d.buttons.includes('stop following')) wrong(`${tag}: TWO QUICK PRESSES DID NOT FOLLOW THE ANIMAL (the camera follows ${d.following}, the card says "${d.buttons.find((b) => /follow/.test(b)) || ''}")`);
    } else console.log(`${tag} 6. no animal stands free for two presses`);

    // ---- 7. what puts the card away lets the animal go
    const follow = async () => {
      await drop(); await back();
      const pk = await tapAnimal(); if (!pk.one) return false;
      await state(() => __genesis.actions.followCreature(true)); await pause(4000);
      const k = await card();
      return k.creature && k.following === k.creature.key;
    };
    // the ✕
    if (await follow()) {
      const x = await state(() => { const el = [...document.querySelectorAll('[class*="_card_"]')].find((e) => e.querySelector('h2')); const b = el ? el.querySelector('button[aria-label="Close"]') : null; if (!b) return null; const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
      if (x) await tap(x.x, x.y);
      await pause(1500);
      const a = await card();
      console.log(`${tag} 7a. the card's ✕ while following: the card ${a.creature ? 'IS STILL THERE' : 'is gone'}, the camera ${a.following === null ? 'follows nothing' : 'STILL FOLLOWS ' + a.following}`);
      if (a.creature || a.following !== null) wrong(`${tag}: THE CARD'S ✕ LEFT THE ANIMAL FOLLOWED OR THE CARD UP`);
    } else console.log(`${tag} 7a. no animal could be followed`);
    // the tour
    if (await follow()) {
      await state(() => __genesis.actions.startTour());
      await pause(1500);
      const a = await card();
      // (the camera is asked to look at the other side of the world: if an animal is still followed it is pulled back)
      const far = await state(() => { const sc = __genesis.scene, d = sc.cam.focusDir(new sc.cam.camera.position.constructor()), pos = sc.grid.pos; let cell = 0, best = -2; for (let i = 0; i < pos.length / 3; i += 7) { const dot = -(pos[i * 3] * d.x + pos[i * 3 + 1] * d.y + pos[i * 3 + 2] * d.z); if (dot > best) { best = dot; cell = i; } } __genesis.actions.flyToCell(cell, 1.4); return cell; });
      await pause(12000);
      const b = await card();
      const turned = await state((c) => { const sc = __genesis.scene, f = sc.cam.focusDir(new sc.cam.camera.position.constructor()), p = sc.grid.pos; return Math.acos(Math.max(-1, Math.min(1, f.x * p[c * 3] + f.y * p[c * 3 + 1] + f.z * p[c * 3 + 2]))) * 180 / Math.PI; }, far);
      await state(() => __genesis.actions.endTour());
      await pause(1000);
      console.log(`${tag} 7b. the tour begun while following: the card ${a.creature ? 'IS STILL THERE' : 'is gone'}, the camera ${a.following === null ? 'follows nothing' : 'STILL FOLLOWS ' + a.following}; sent to the far side of the world, twelve seconds later it is ${turned.toFixed(0)} degrees short of there`);
      if (turned > 60) wrong(`${tag}: THE VIEW CANNOT LEAVE THE ANIMAL WHILE THE TOUR RUNS (${turned.toFixed(0)} degrees short of where it was sent)`);
      void b;
      if (a.following !== null) wrong(`${tag}: THE TOUR PUTS THE CARD AWAY AND THE CAMERA GOES ON FOLLOWING THE ANIMAL`);
    } else console.log(`${tag} 7b. no animal could be followed`);
    // a thing in the sky
    if (await follow()) {
      const things = await state(() => __genesis.actions.skyThings());
      await state(() => { const g = __genesis; const id = g.actions.skyThings()[0]; if (id) g.update({ skyThing: id, creature: null, selectedSpecies: -1, whyEvent: -1, panel: 'none' }); });
      await pause(2500);
      const a = await card();
      console.log(`${tag} 7c. a thing in the sky chosen while following (${things.length} to choose from): ${things.length ? `the sky's card "${a.sky}", the camera ${a.following === null ? 'follows nothing' : 'STILL FOLLOWS ' + a.following}` : 'nothing in the sky to choose'}`);
      if (things.length && a.following !== null) wrong(`${tag}: A THING IN THE SKY IS LOOKED AT AND THE CAMERA GOES ON FOLLOWING THE ANIMAL`);
      await state(() => __genesis.update({ skyThing: '' }));
    } else console.log(`${tag} 7c. no animal could be followed`);

    // the film (each of its shots sends the camera to where a thing happened: a camera that follows an animal stays)
    if (await follow()) {
      await state(() => __genesis.actions.playFilm(1, false));
      await pause(7000);
      const a = await card();
      const f = await state(() => ({ film: !!__genesis.state.film, dist: __genesis.scene.cam.dist }));
      await state(() => { const g = __genesis; if (g.state.film) g.actions.stopFilm(); });
      await pause(1500);
      console.log(`${tag} 7d. the film begun while following: ${f.film ? `the film runs, the camera ${a.following === null ? 'follows nothing' : 'STILL FOLLOWS ' + a.following}, ${f.dist.toFixed(2)} from the ground` : 'no film began (the check cannot tell)'}`);
      if (f.film && a.following !== null) wrong(`${tag}: THE FILM RUNS AND THE CAMERA GOES ON FOLLOWING THE ANIMAL`);
    } else console.log(`${tag} 7d. no animal could be followed`);

    // ---- 8. an animal that is no longer there
    if (await follow()) {
      const key = (await card()).creature.key;
      // (the view goes to the far side: the animals around it are others, and this one is no longer among them)
      await state(() => { const g = __genesis, sc = g.scene; sc.follow(null); const d = sc.cam.focusDir(new (sc.cam.camera.position.constructor)()); let far = 0, best = -2; const pos = sc.grid.pos; for (let i = 0; i < pos.length / 3; i += 7) { const dot = -(pos[i * 3] * d.x + pos[i * 3 + 1] * d.y + pos[i * 3 + 2] * d.z); if (dot > best) { best = dot; far = i; } } g.actions.flyToCell(far, 0.07); });
      const gone = await until((k) => !__genesis.scene.creatures.byKey(k), 90000, key);
      await pause(3000);
      const a = await card();
      // the card still says what it said; "stop following" (or "follow") is pressed
      const says = a.buttons.find((b) => /follow/.test(b)) || '';
      await state(() => __genesis.scene.follow(null));
      if (a.there && says) { p = await press(says, 0, true, 'page'); await pause(2000); }
      const b = await card();
      const says2 = b.buttons.find((x) => /follow/.test(x)) || '';
      await shot('8-gone');
      console.log(`${tag} 8. the view gone to the far side: the animal is ${gone ? 'no longer among those around the view' : 'STILL THERE (the check cannot tell)'}; its card ${a.there ? `stays ("${a.title}", doing "${a.kv.doing}", family ${a.outOfSight ? '"out of sight"' : a.family.join(', ')}), says "${says}"` : 'is gone'}${a.there && says ? `; that pressed: it says "${says2}", the camera follows ${b.following === null ? 'nothing' : b.following}` : ''}`);
      if (gone && a.there && says === 'stop following' && says2 === 'stop following') wrong(`${tag}: THE CARD OF AN ANIMAL THAT IS GONE GOES ON SAYING "stop following" WHEN THAT IS PRESSED`);
      if (gone && a.there && says === 'follow (F)' && says2 === 'stop following' && b.following === null) wrong(`${tag}: THE CARD OF AN ANIMAL THAT IS GONE SAYS IT IS FOLLOWED`);
    } else console.log(`${tag} 8. no animal could be followed`);

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log(`   ${tag} console:`, errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'AN ANIMAL\'S CARD HOLDS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
