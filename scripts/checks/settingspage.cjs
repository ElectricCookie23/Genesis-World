// "World and settings", pressed through. The panel is a long list of switches and choices; each is found by the
// words of its row, scrolled into sight, and pressed with a real press where it stands (a press that falls on
// something else is reported). On a phone and on a computer:
//   1. every on/off switch: the state turns and the button says so;
//   2. the page is opened again: which switches are as they were left; then each is turned back;
//   3. every choice of Quality, Interface size, Overlay and Photo filter: the state follows, and at each interface
//      size the panel stays inside the screen;
//   4. the sliders of Music and Sound moved by the keyboard;
//   5. "Save this planet": a saved planet is listed; time runs on; "load" brings back the very year it was saved
//      at (before history the world moves in steps of fifteen thousand years and the clock runs between them: a
//      planet saved at "year 537 thousand" opened at 525 thousand, decision 286); "✕" takes the saved planet off
//      the list and out of the browser's storage.
//   6. "Slow down on big events" turned off and the page opened again as a visitor opens it: it starts.
// Usage: node settingspage.cjs [sizes, default 390x844,1280x720]
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=128&esize=128&eiter=60';
const SWITCHES = [['Countries on the map', 'showCountries'], ['Interface sounds', 'uiSounds'], ['Slow down on big events', 'slowOnEvents'], ['Documentary director', 'director'], ['Compare ages to Earth', 'earthNotes'], ['Hear the planet', 'pulseSound'], ['Colour-blind safe overlays', 'colorblind'], ['Reduced motion', 'reducedMotion']];
const CHOICES = [['Quality', 'quality', ['low', 'medium', 'high', 'ultra', 'medium']], ['Interface size', 'uiScale', ['small', 'large', 'larger', 'normal']], ['Overlay', 'overlay', ['temp', 'rain', 'life', 'people', 'fossils', 'nations', 'fungal', 'diversity', 'oxygen', 'none']], ['Photo filter', 'photoFilter', ['vivid', 'faded', 'sepia', 'noir', 'none']]];
const SCALE = { small: 0.9, normal: 1, large: 1.15, larger: 1.3 };
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of (process.argv[2] || '390x844,1280x720').split(',').map((x) => x.split('x').map(Number))) {
    const tag = size.join('x');
    const h = await open('webgl', Q, size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    const get = (key) => page.evaluate((key) => __genesis.state[key], key);
    const openPanel = async () => { await page.evaluate(() => { const g = __genesis; g.update({ panel: 'settings', uiHidden: false, hintStep: 9 }); }); await pause(1500); };
    // the button of a row, found by the row's words (and the button's own, where a row has several), scrolled into
    // sight; where it is and whether it is the thing on top there
    const find = (row, button) => page.evaluate(({ row, button }) => {
      const panel = [...document.querySelectorAll('h2')].find((x) => /World and settings/.test(x.textContent || ''))?.closest('[class*="_panel_"]');
      if (!panel) return { why: 'the panel is not open' };
      const r = [...panel.querySelectorAll('[class*="_row_"]')].find((x) => (x.firstElementChild?.textContent || '').trim().startsWith(row));
      if (!r) return { why: `no row "${row}"` };
      const bs = [...r.querySelectorAll('button, input')];
      const b = button ? bs.find((x) => (x.textContent || '').trim() === button) : bs[0];
      if (!b) return { why: `no button "${button}" in "${row}"` };
      b.scrollIntoView({ block: 'center' });
      const q = b.getBoundingClientRect(), x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2, top = document.elementFromPoint(x, y);
      const p = panel.getBoundingClientRect();
      return { x, y, says: (b.textContent || '').trim(), onTop: !!top && (top === b || b.contains(top)), under: top ? (top.className || top.tagName).toString().slice(0, 40) : 'nothing', w: Math.round(q.width), hgt: Math.round(q.height), inside: q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight, panel: [Math.round(p.left), Math.round(p.top), Math.round(p.right), Math.round(p.bottom)] };
    }, { row, button });
    // (pressed where it stands once it stands still: a row that moves between the look and the press, as a late
    // font or a row added above it moves it, is looked at again, and is told of)
    const press = async (row, button) => {
      let f = await find(row, button);
      if (f.why) { wrong(`${tag}: ${f.why}`); return null; }
      for (let k = 0; k < 6; k++) {
        await pause(250);
        const again = await find(row, button);
        if (again.why) { wrong(`${tag}: ${again.why}`); return null; }
        const moved = Math.hypot(again.x - f.x, again.y - f.y);
        f = again;
        if (moved < 1.5) break;
        console.log(`   (${tag}: "${row}" moved ${Math.round(moved)} px while it was looked at)`);
      }
      if (!f.onTop || !f.inside) { wrong(`${tag}: "${row}"${button ? ' "' + button + '"' : ''} CANNOT BE PRESSED (${f.inside ? 'under ' + f.under : 'outside the screen'})`); return null; }
      await page.mouse.click(f.x, f.y);
      await pause(700);
      return f;
    };

    await pause(5000);
    await page.evaluate(() => __genesis.setSpeed(0));
    await openPanel();

    // 1. the switches
    const left = {};
    const turned = [];
    for (const [row, key] of SWITCHES) {
      const before = await get(key);
      const f = await press(row);
      if (!f) continue;
      const after = await get(key), says = (await find(row)).says;
      left[key] = after;
      if (after === before) wrong(`${tag}: "${row}" DID NOT TURN (${key} stays ${before})`);
      else if (says !== (after ? 'on' : 'off')) wrong(`${tag}: "${row}" is ${after} and its button says "${says}"`);
      else turned.push(`${key} ${before ? 'on' : 'off'} to ${after ? 'on' : 'off'}`);
    }
    console.log(`${tag} 1. switches turned by a press: ${turned.length} of ${SWITCHES.length} (${turned.join(', ')})`);

    // 2. opened again (the harness turns "Slow down on big events" off at every opening, so what the browser
    // kept of it is read before; "Documentary director" follows the way of playing, on in Watch mode, and is not
    // kept)
    const slowKept = await page.evaluate(() => localStorage.getItem('genesis:slow'));
    if (slowKept !== (left.slowOnEvents ? '1' : '0')) wrong(`${tag}: "Slow down on big events" IS NOT KEPT (left ${left.slowOnEvents}, the browser holds ${slowKept})`);
    await h.go(Q);
    await pause(5000);
    await page.evaluate(() => __genesis.setSpeed(0));
    await openPanel();
    const lost = [];
    const KEPT = SWITCHES.filter(([, key]) => key !== 'director' && key !== 'slowOnEvents');
    for (const [row, key] of KEPT) { if (key in left && (await get(key)) !== left[key]) lost.push(row); }
    console.log(`${tag} 2. the page opened again: ${KEPT.length - lost.length} of ${KEPT.length} switches as they were left${lost.length ? '; NOT AS LEFT: ' + lost.join(', ') : ''}; "Slow down on big events" in the browser's storage: ${slowKept === '1' ? 'on' : slowKept === '0' ? 'off' : 'nothing'}, left ${left.slowOnEvents ? 'on' : 'off'}`);
    if (lost.length) wrong(`${tag}: ${lost.length} SWITCHES CAME BACK OTHER THAN THEY WERE LEFT`);
    for (const [row, key] of SWITCHES) { if (key in left && (await get(key)) === left[key]) await press(row); }

    // 3. the choices
    for (const [row, key, values] of CHOICES) {
      const got = [];
      for (const v of values) {
        const f = await press(row, v);
        if (!f) continue;
        const now = await get(key), want = key === 'uiScale' ? SCALE[v] : v;
        if (now !== want) wrong(`${tag}: ${row} "${v}" pressed and ${key} is ${now}`);
        else got.push(v);
        if (key === 'uiScale') {
          await pause(800);
          const g = await find(row, v);
          if (g.panel && (g.panel[0] < -1 || g.panel[2] > size[0] + 1 || g.panel[3] > size[1] + 1)) wrong(`${tag}: AT INTERFACE SIZE "${v}" THE PANEL LEAVES THE SCREEN (${g.panel.join(', ')})`);
          if (!g.onTop || !g.inside) wrong(`${tag}: AT INTERFACE SIZE "${v}" ITS OWN BUTTON CANNOT BE PRESSED AGAIN`);
        }
      }
      console.log(`${tag} 3. ${row}: ${got.length} of ${values.length} choices taken (${got.join(', ')})`);
    }

    // 4. the sliders
    for (const [row, key] of [['Music', 'musicVolume'], ['Sound', 'soundVolume']]) {
      const before = await get(key);
      const f = await find(row);
      if (f.why) { wrong(`${tag}: ${f.why}`); continue; }
      await page.evaluate((row) => { const panel = [...document.querySelectorAll('h2')].find((x) => /World and settings/.test(x.textContent || '')).closest('[class*="_panel_"]'); const r = [...panel.querySelectorAll('[class*="_row_"]')].find((x) => (x.firstElementChild?.textContent || '').trim() === row); r.querySelector('input').focus(); }, row);
      const key2 = before > 0.5 ? 'ArrowLeft' : 'ArrowRight';
      for (let k = 0; k < 3; k++) await page.keyboard.press(key2);
      await pause(500);
      const after = await get(key);
      console.log(`${tag} 4. ${row}: ${before} to ${after} by three presses of ${key2}; the slider is ${f.w} by ${f.hgt} px`);
      if (Math.abs(after - before) < 0.1) wrong(`${tag}: THE SLIDER OF ${row.toUpperCase()} DID NOT MOVE`);
      for (let k = 0; k < 3; k++) await page.keyboard.press(before > 0.5 ? 'ArrowRight' : 'ArrowLeft');
    }

    // 5. a saved planet
    const stored = (slot) => page.evaluate((slot) => new Promise((res) => { const r = indexedDB.open('keyval-store'); r.onerror = () => res(-2); r.onsuccess = () => { try { const q = r.result.transaction('keyval').objectStore('keyval').get(`genesis:slot:${slot}`); q.onsuccess = () => res(q.result ? (q.result.simYear ?? 1) : -1); q.onerror = () => res(-2); } catch (e) { res(-1); } }; }), slot);
    const year = () => page.evaluate(() => __genesis.state.stats.simYear);
    await page.evaluate(() => { const g = __genesis; g.update({ panel: 'none' }); g.setSpeed(4); });
    await pause(8000);
    await page.evaluate(() => __genesis.setSpeed(0));
    await pause(2500);
    await openPanel();
    const y0 = await year(), n0 = (await get('slots')).length;
    await press('Save this planet');
    await pause(3000);
    const slots = await get('slots');
    const mine = slots[slots.length - 1];
    const inStore = mine ? await stored(mine.slot) : -1;
    console.log(`${tag} 5. "save" at year ${Math.round(y0).toLocaleString('en')}: ${slots.length - n0} more saved planet${mine ? `, "${mine.name}"` : ''}; in storage: ${inStore < 0 ? 'NOTHING' : 'year ' + Math.round(inStore).toLocaleString('en')}`);
    if (slots.length !== n0 + 1 || !mine) wrong(`${tag}: NO SAVED PLANET LISTED`);
    else {
      if (inStore < 0) wrong(`${tag}: THE SAVED PLANET IS NOT IN STORAGE`);
      await page.evaluate(() => { const g = __genesis; g.update({ panel: 'none' }); g.setSpeed(4); });
      await pause(10000);
      await page.evaluate(() => __genesis.setSpeed(0));
      await pause(2500);
      const y1 = await year();
      await openPanel();
      await press(mine.name, 'load');
      await pause(6000);
      const y2 = await year(), speed = await get('speedIndex');
      console.log(`${tag}    time ran on to year ${Math.round(y1).toLocaleString('en')}; "load" pressed: year ${Math.round(y2).toLocaleString('en')}, time ${speed === 0 ? 'held' : 'running at speed ' + speed}`);
      if (y1 <= y0) wrong(`${tag}: TIME DID NOT RUN`);
      if (y2 !== y0) wrong(`${tag}: "load" DID NOT BRING THE SAVED YEAR BACK`);
      await openPanel();
      await press(mine.name, '✕');
      await pause(2500);
      const n2 = (await get('slots')).length, gone = await stored(mine.slot);
      console.log(`${tag}    "✕" pressed: ${n2} saved planets listed, in storage: ${gone < 0 ? 'nothing' : 'STILL THERE'}`);
      if (n2 !== n0 || gone >= 0) wrong(`${tag}: THE SAVED PLANET WAS NOT TAKEN AWAY`);
    }

    // 6. "Slow down on big events" off, and the page opened again as a visitor opens it (not by the harness, which
    // sets that switch itself once the page is up): it starts, with the switch off. For three hours it did not:
    // the stored switch was told to a simulation not yet made, decision 289.
    await openPanel();
    if (await get('slowOnEvents')) await press('Slow down on big events');
    const stored6 = await page.evaluate(() => localStorage.getItem('genesis:slow'));
    await page.goto(page.url());
    const up = await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet, null, { timeout: 120000 }).then(() => true).catch(() => false);
    const slow6 = up ? await get('slowOnEvents') : null;
    console.log(`${tag} 6. "Slow down on big events" off (the browser holds "${stored6}"), the page opened again: ${up ? 'it starts, the switch ' + (slow6 ? 'ON' : 'off') : 'IT DOES NOT START'}`);
    if (stored6 !== '0') wrong(`${tag}: THE SWITCH TURNED OFF IS NOT KEPT`);
    if (!up) wrong(`${tag}: THE PAGE DOES NOT START WITH THAT SWITCH OFF`);
    else if (slow6) wrong(`${tag}: THE SWITCH CAME BACK ON`);

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'EVERY SWITCH AND CHOICE IN THE SETTINGS DOES WHAT IT SAYS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
