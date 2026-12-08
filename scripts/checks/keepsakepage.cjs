// The keepsakes of "World and settings", each asked for by a real press on its button, and what the browser was
// then given to save looked at: a photo, a photo through a filter, a three second GIF, a video, the book of the
// planet's history, the link to this world, a fork of the timeline, and a new world. On a computer and a phone:
//   1. "save PNG": a picture of the size of the view, with a planet in it (not one flat colour);
//   2. the filter "noir", then "save PNG": the same view in greys;
//   3. "save GIF": a GIF that the browser can read, of thirty frames;
//   4. "record", four seconds, "stop and save": a video with something in it, and the button back at "record";
//   5. "make book": a PDF with a page for its cover and more, properly ended;
//   6. "copy link": where the browser gives its clipboard, the link is in it and a notice says so; where it does
//      not, the link is put up to be copied by hand. The link is this page's address with this seed;
//   7. "fork": on a computer a second future runs beside this one, from the same year; on a phone the point is
//      kept to rewind to;
//   8. "new seed": the page opens another world.
// Usage: node keepsakepage.cjs <out dir> [sizes, default 1280x720,390x844]
const fs = require('fs');
const { open } = require('./h.cjs');
const Q = '&noadapt&dsize=128&esize=128&eiter=60';
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  for (const size of (process.argv[3] || '1280x720,390x844').split(',').map((x) => x.split('x').map(Number))) {
    const tag = size.join('x');
    const h = await open('webgl', Q, size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    const SEED = process.env.SEED || 'amber-reef-101';
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({ type: d.type(), says: d.message(), value: d.defaultValue() }); d.accept().catch(() => {}); });
    const openPanel = async () => { await page.evaluate(() => { const g = __genesis; g.update({ panel: 'settings', uiHidden: false, hintStep: 9 }); }); await pause(1500); };
    const find = (row, button) => page.evaluate(({ row, button }) => {
      const panel = [...document.querySelectorAll('h2')].find((x) => /World and settings/.test(x.textContent || ''))?.closest('[class*="_panel_"]');
      if (!panel) return { why: 'the panel is not open' };
      const r = [...panel.querySelectorAll('[class*="_row_"]')].find((x) => (x.firstElementChild?.textContent || '').trim().startsWith(row));
      if (!r) return { why: `no row "${row}"` };
      const bs = [...r.querySelectorAll('button')];
      const b = button ? bs.find((x) => (x.textContent || '').trim() === button) : bs[0];
      if (!b) return { why: `no button "${button}" in "${row}"` };
      b.scrollIntoView({ block: 'center' });
      const q = b.getBoundingClientRect(), x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2, top = document.elementFromPoint(x, y);
      return { x, y, says: (b.textContent || '').trim(), onTop: !!top && (top === b || b.contains(top)), inside: q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight };
    }, { row, button });
    // (pressed where it stands once it stands still, as in settingspage.cjs)
    const press = async (row, button) => {
      let f = await find(row, button);
      for (let k = 0; k < 6 && !f.why; k++) { await pause(250); const again = await find(row, button); if (again.why) { f = again; break; } const moved = Math.hypot(again.x - f.x, again.y - f.y); f = again; if (moved < 1.5) break; }
      if (f.why) { wrong(`${tag}: ${f.why}`); return null; }
      if (!f.onTop || !f.inside) { wrong(`${tag}: "${row}" CANNOT BE PRESSED`); return null; }
      await page.mouse.click(f.x, f.y);
      return f;
    };
    // what a press gives the browser to save, or nothing within the time
    const saved = async (row, button, ms) => {
      const wait = page.waitForEvent('download', { timeout: ms }).catch(() => null);
      const f = await press(row, button);
      if (!f) return null;
      const d = await wait;
      if (!d) return null;
      const name = d.suggestedFilename(), path = `${out}/${tag}-${name}`;
      await d.saveAs(path);
      return { name, path, bytes: fs.readFileSync(path) };
    };
    // a picture read by the page: its size, how light it is, how far its lightest and darkest parts are apart, and
    // how far from grey its colours are
    const picture = (bytes, type) => page.evaluate(async ({ b64, type }) => {
      const blob = await (await fetch(`data:${type};base64,${b64}`)).blob();
      const bmp = await createImageBitmap(blob);
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let sum = 0, lo = 255, hi = 0, tint = 0, n = 0;
      for (let i = 0; i < d.length; i += 4 * 37) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; lo = Math.min(lo, l); hi = Math.max(hi, l); tint += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); n++; }
      let frames = 1;
      if (type === 'image/gif' && 'ImageDecoder' in window) { const dec = new ImageDecoder({ data: await blob.arrayBuffer(), type }); await dec.tracks.ready; frames = dec.tracks.selectedTrack.frameCount; }
      return { w: bmp.width, h: bmp.height, light: Math.round(sum / n), spread: Math.round(hi - lo), tint: Math.round((tint / n) * 10) / 10, frames };
    }, { b64: bytes.toString('base64'), type });

    await pause(5000);
    await h.warp(40);
    await page.evaluate(() => { const g = __genesis; g.update({ uiHidden: false }); g.setSpeed(0); });
    await pause(3000);
    const view = await page.evaluate(() => { const c = document.querySelector('canvas'); return { w: c.width, h: c.height, year: __genesis.state.stats.simYear, stage: __genesis.state.stats.stage }; });
    await openPanel();

    // 1. a photo
    let s = await saved('Save a photo', null, 60000);
    if (!s) wrong(`${tag}: "save PNG" GAVE NOTHING TO SAVE`);
    else {
      const p = await picture(s.bytes, 'image/png');
      console.log(`${tag} 1. "save PNG": ${s.name}, ${Math.round(s.bytes.length / 1024)} KB, ${p.w} by ${p.h} (the view is ${view.w} by ${view.h}), lightness ${p.light} of 255, from darkest to lightest ${p.spread}, colour ${p.tint}`);
      if (p.w !== view.w || p.h !== view.h) wrong(`${tag}: THE PHOTO IS NOT THE SIZE OF THE VIEW`);
      if (p.spread < 40) wrong(`${tag}: THE PHOTO IS ONE FLAT COLOUR`);
      if (!new RegExp(`^exo-planet-${SEED}-\\d+My\\.png$`).test(s.name)) wrong(`${tag}: THE PHOTO'S NAME IS "${s.name}"`);
      // 2. through a filter
      await press('Photo filter', 'noir');
      await pause(800);
      const t = await saved('Save a photo', null, 60000);
      if (!t) wrong(`${tag}: "save PNG" WITH A FILTER GAVE NOTHING`);
      else {
        const q = await picture(t.bytes, 'image/png');
        console.log(`${tag} 2. through "noir": lightness ${q.light}, from darkest to lightest ${q.spread}, colour ${q.tint} (it was ${p.tint})`);
        if (q.tint > 1.5 || q.spread < 40) wrong(`${tag}: THE FILTERED PHOTO IS NOT THE VIEW IN GREYS`);
      }
      await press('Photo filter', 'none');
      await pause(500);
    }

    // 3. a GIF
    const t3 = Date.now();
    s = await saved('Save a GIF', null, 400000);
    if (!s) wrong(`${tag}: "save GIF" GAVE NOTHING TO SAVE in 400 s (the notice: "${await page.evaluate(() => __genesis.state.notice || '')}")`);
    else {
      const head = s.bytes.subarray(0, 6).toString('latin1');
      const p = await picture(s.bytes, 'image/gif').catch((e) => ({ why: String(e).slice(0, 80) }));
      console.log(`${tag} 3. "save GIF": ${s.name}, ${Math.round(s.bytes.length / 1024)} KB after ${Math.round((Date.now() - t3) / 1000)} s, begins "${head}", ${p.why ? 'CANNOT BE READ: ' + p.why : `${p.w} by ${p.h}, ${p.frames} frames, from darkest to lightest ${p.spread}`}`);
      if (head !== 'GIF89a' || p.why) wrong(`${tag}: THE GIF CANNOT BE READ`);
      else { if (p.frames !== 30) wrong(`${tag}: THE GIF HAS ${p.frames} FRAMES, NOT 30`); if (p.spread < 40) wrong(`${tag}: THE GIF IS ONE FLAT COLOUR`); if (p.w !== 480) wrong(`${tag}: THE GIF IS ${p.w} WIDE`); }
    }
    await pause(3000);

    // 4. a video
    await openPanel();
    const f4 = await press('Record video', 'record');
    await pause(4000);
    const rec = await page.evaluate(() => ({ on: __genesis.state.recording, notice: __genesis.state.notice || '' }));
    if (!f4 || !rec.on) wrong(`${tag}: "record" DID NOT BEGIN (the notice: "${rec.notice}")`);
    else {
      s = await saved('Record video', 'stop and save', 60000);
      await pause(1500);
      const after = await page.evaluate(() => __genesis.state.recording);
      const says = (await find('Record video')).says;
      console.log(`${tag} 4. "record", four seconds, "stop and save": ${s ? `${s.name}, ${Math.round(s.bytes.length / 1024)} KB` : 'NOTHING'}; the button now says "${says}"`);
      if (!s || s.bytes.length < 2000) wrong(`${tag}: THE VIDEO IS EMPTY OR MISSING`);
      if (after || says !== 'record') wrong(`${tag}: THE RECORDING DID NOT END`);
    }

    // 5. the book
    s = await saved('History of this planet', null, 240000);
    if (!s) wrong(`${tag}: "make book" GAVE NOTHING TO SAVE`);
    else {
      const text = s.bytes.toString('latin1');
      const pages = (text.match(/\/Type\s*\/Page\b/g) || []).length;
      console.log(`${tag} 5. "make book" in a world of ${view.stage} at year ${(view.year / 1e6).toFixed(1)} million: ${s.name}, ${Math.round(s.bytes.length / 1024)} KB, begins "${text.slice(0, 8).trim()}", ${pages} pages, ${/%%EOF\s*$/.test(text) ? 'ended properly' : 'NOT ENDED'}`);
      if (!text.startsWith('%PDF-') || !/%%EOF\s*$/.test(text)) wrong(`${tag}: THE BOOK IS NOT A WHOLE PDF`);
      if (pages < 2) wrong(`${tag}: THE BOOK HAS ${pages} PAGES`);
    }

    // 6. the link
    const want = await page.evaluate((seed) => `${location.origin}${location.pathname}?seed=${seed}`, SEED);
    await press('Seed code');
    let shown, n1 = '';
    for (let k = 0; k < 20 && !shown && !n1; k++) { await pause(500); shown = dialogs.find((d) => d.type === 'prompt'); n1 = await page.evaluate(() => __genesis.state.notice || ''); }
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await press('Seed code');
    await pause(1500);
    const n2 = await page.evaluate(() => __genesis.state.notice || '');
    const clip = await page.evaluate(() => navigator.clipboard.readText().catch((e) => 'unread: ' + String(e).slice(0, 60)));
    console.log(`${tag} 6. "copy link" without the clipboard: ${shown ? `put up to be copied by hand, "${shown.value}"` : n1 ? `the notice "${n1.slice(0, 50)}"` : 'NOTHING'}; with it: the clipboard holds "${clip}", the notice "${n2.slice(0, 50)}"`);
    if (!shown && !/copied/i.test(n1)) wrong(`${tag}: WITHOUT THE CLIPBOARD NOTHING WAS SHOWN`);
    if (shown && shown.value !== want) wrong(`${tag}: THE LINK SHOWN IS NOT THIS WORLD'S (${want})`);
    if (clip !== want) wrong(`${tag}: THE CLIPBOARD DOES NOT HOLD THIS WORLD'S LINK (${want})`);
    if (!/copied/i.test(n2)) wrong(`${tag}: NO NOTICE THAT THE LINK WAS COPIED`);

    // 7. a fork
    const before = await page.evaluate(() => ({ points: __genesis.state.timeline.length, year: __genesis.state.stats.simYear }));
    await press('Fork the timeline here');
    await pause(1500);
    const told = await page.evaluate(() => __genesis.state.notice || '');
    // (the second future is a second simulation, which first has to take up the world it was handed)
    for (let k = 0; k < 60; k++) { await pause(2000); if (await page.evaluate((y) => { const s = __genesis.state; return s.mobile || (!!s.other && !!s.other.stats && s.other.stats.simYear >= y); }, before.year)) break; }
    await pause(3000);
    const fork = await page.evaluate(() => { const s = __genesis.state; return { other: s.other ? { at: s.other.forkedAt, year: s.other.stats ? s.other.stats.simYear : -1 } : null, points: s.timeline.map((t) => t.title), notice: s.notice || '', mobile: s.mobile }; });
    console.log(`${tag} 7. "fork" at year ${Math.round(before.year).toLocaleString('en')}: ${fork.other ? `a second future, forked at ${Math.round(fork.other.at).toLocaleString('en')}, now at year ${Math.round(fork.other.year).toLocaleString('en')}` : 'no second future'}; points to rewind to: ${before.points} to ${fork.points.length}${fork.points.includes('Fork point') ? ', "Fork point" among them' : ''}; the notice "${told.slice(0, 60)}"`);
    if (!told) wrong(`${tag}: NO NOTICE OF THE FORK`);
    if (!fork.points.includes('Fork point')) wrong(`${tag}: NO FORK POINT TO REWIND TO`);
    if (!fork.mobile && (!fork.other || fork.other.year !== before.year)) wrong(`${tag}: NO SECOND FUTURE FROM THE SAME YEAR`);
    if (fork.mobile && fork.other) wrong(`${tag}: A SECOND FUTURE RUNS ON A PHONE`);

    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }

    // 8. a new world
    await openPanel();
    await Promise.all([page.waitForNavigation({ timeout: 120000 }).catch(() => null), press('Start a new world')]);
    // (the new page is opened as a player's is, without the checks' "&webgl": only its address is looked at here)
    await pause(2000);
    const world = await page.evaluate(() => ({ seed: new URLSearchParams(location.search).get('seed'), query: location.search })).catch(() => ({ seed: '', query: 'unread' }));
    console.log(`${tag} 8. "new seed": the page is at "${world.query}"`);
    if (!world.seed || world.seed === SEED || !/^[a-z]+-[a-z]+-\d+$/.test(world.seed)) wrong(`${tag}: NO NEW WORLD`);
    await h.browser.close();
  }
  console.log(bad === 0 ? 'EVERY KEEPSAKE IS GIVEN, AND IS WHAT IT SAYS' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
