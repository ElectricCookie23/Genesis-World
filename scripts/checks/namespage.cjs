// A press on a country's name on the planet opens a country, every time. The names are drawn from the towns as the
// scene last grouped them and the countries are listed by the simulation; in a world of some hundreds of countries
// that rise and fall every few years one is often a step ahead of the other, and a press on a name whose country
// had just ended, or over a town whose new country the scene did not yet know the name of, found no country; and a
// moon, a ship or the ring of works behind a name took the press before the name did, 5 presses of 55 (the
// mission's task "Open a country" was tried three times over on a tablet, 2026-12-06). A name now takes the press
// before what lies behind it, and opens the country that holds the town under it (decision 284). Here, in a world
// skipped on to a late age and lived at the pace of history for some minutes, with the planet turned now and
// then: every name showing is pressed (the page's own answer to a tap, at the middle of the name), and each press
// must open a country's panel. One name is pressed by a real click as well.
// Usage: node namespage.cjs      (SECS=240, ERA=8, SIZE=1280x720)
const { open } = require('./h.cjs');
const size = (process.env.SIZE || '1280x720').split('x').map(Number);
(async () => {
  let bad = 0;
  const wrong = (what) => { bad++; console.log('   ' + what); };
  const h = await open('webgl', '&noadapt&dsize=96&esize=96&eiter=40', size);
  const page = h.page, pause = (ms) => page.waitForTimeout(ms);
  await pause(6000);
  await page.evaluate((e) => { __genesis.update({ hintStep: 9 }); __genesis.actions.skipTo(e); }, Number(process.env.ERA || 8));
  const t0 = Date.now();
  for (;;) { await pause(8000); const st = await page.evaluate(() => { const s = __genesis.state.stats; return s ? s.skipTo ?? null : 0; }); if (st === null || Date.now() - t0 > 40 * 60000) break; }
  await page.evaluate(() => { const g = __genesis; g.actions.setMode('experiment'); g.update({ panel: 'none', uiHidden: false }); g.actions.goTo('space'); g.setSpeed(3); });
  await pause(7000);
  let looks = 0, pressed = 0, opened = 0, other = 0, clicked = false, one = false; const nothing = [];
  const from = Date.now();
  while (Date.now() - from < Number(process.env.SECS || 240) * 1000) {
    const r = await page.evaluate(() => {
      const g = __genesis, s = g.state, out = [];
      if (s.visit) g.actions.answerVisit(''); if (s.catastrophe) g.update({ catastrophe: null }); if (s.speedIndex !== 3) g.setSpeed(3);
      const live = s.realms.filter((x) => x.ended < 0);
      for (const el of document.querySelectorAll('[data-capital]')) {
        if (!(Number(el.style.opacity) > 0.35)) continue;
        const b = el.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, t = document.elementFromPoint(x, y);
        if (!t || t.tagName !== 'CANVAS') continue;
        g.update({ panel: 'none', skyThing: '', creature: null, nationDetail: null });
        g.scene.cam.onTap(x, y, false);
        const cap = Number(el.dataset.capital), name = el.dataset.name;
        out.push({ name, x, y, did: s.panel === 'nation' ? 'country' : s.skyThing ? 'sky' : s.creature ? 'animal' : 'nothing', known: live.some((c) => c.capital === cap) ? 'its capital is a living country\'s' : live.some((c) => c.name === name) ? 'a living country has its name' : s.realms.some((c) => c.name === name) ? 'the country of that name has ended' : 'no country of that name is on record' });
        g.update({ panel: 'none', skyThing: '', creature: null });
      }
      return { out, year: Math.round(s.stats.simYear), live: live.length, drawn: s.nations.length };
    });
    looks++;
    // (between the looks the clock is slowed: the looking itself takes this machine some seconds, and at the pace of
    // history each of them is twenty-five years. Fourteen centuries into its space age a people may sign its last
    // border away, and a world of one country shows no names to press: with the fix of decision 302 the seed's
    // world came to that a minute into this check, 14 presses in 23 looks. The names are still pressed while
    // history runs at its pace, after two and a half seconds of it, and the real click falls before the clock is slowed.)
    one = r.live <= 1;
    for (const n of r.out) { pressed++; if (n.did === 'country') opened++; else if (n.did === 'nothing') nothing.push(`${n.name} in year ${r.year.toLocaleString('en')} (${n.known})`); else other++; }
    if (looks === 1) console.log(`year ${r.year.toLocaleString('en')}: ${r.live} living countries, ${r.drawn} names drawn, ${r.out.length} showing`);
    // one real click, on the first name that shows
    if (!clicked && r.out.length) {
      const n = r.out[0]; clicked = true;
      await page.mouse.click(n.x, n.y); await pause(1200);
      const panel = await page.evaluate(() => __genesis.state.panel);
      console.log(`a real click on the name "${n.name}": panel "${panel}"`);
      if (panel !== 'nation' && n.did === 'country') wrong('A REAL CLICK ON A NAME OPENED NO COUNTRY');
      await page.evaluate(() => __genesis.update({ panel: 'none' }));
    }
    await page.evaluate(() => __genesis.setSpeed(2));
    // (where fewer than three names face the viewer the planet is turned a good way on, to where the countries are:
    // with the small drag alone a run that began over an ocean pressed 18 names in 17 looks)
    if (r.out.length < 3) await page.evaluate(() => { const c = __genesis.scene.cam; c.flyTo(c.lon + 1.1, 0.25 - c.lat, c.dist); });
    else if (looks % 4 === 0) { await page.mouse.move(size[0] / 2, size[1] / 2); await page.mouse.down(); await page.mouse.move(size[0] / 2 - 160, size[1] / 2 + (looks % 8 ? 30 : -30), { steps: 6 }); await page.mouse.up(); }
    if (one && looks > 3) break;
    await page.evaluate(() => __genesis.setSpeed(3));
    await pause(2500);
  }
  console.log(`${looks} looks, ${pressed} presses on names: ${opened} opened a country, ${other} fell on a thing in the sky or an animal, ${nothing.length} did nothing`);
  for (const n of nothing.slice(0, 8)) console.log(`   nothing: ${n}`);
  if (pressed < 40) wrong(one ? 'THE WORLD BECAME ONE COUNTRY BEFORE ENOUGH NAMES SHOWED TO SAY ANYTHING' : 'TOO FEW NAMES SHOWED TO SAY ANYTHING');
  if (nothing.length) wrong('A PRESS ON A NAME DID NOTHING');
  if (other) wrong('A PRESS ON A NAME FELL ON WHAT LIES BEHIND IT');
  const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
  if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
  await h.browser.close();
  console.log(bad === 0 ? 'A PRESS ON A COUNTRY\'S NAME OPENS A COUNTRY' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
