// A great event's card beside an open panel, on screens wider than a phone. With a panel open the card stands to
// the left of it, after the mission's column, in what room is left: on a wide laptop that is a card 380 points
// wide, but the room shrinks with the screen, and at 844 wide (a phone on its side) the card was a strip 42 points
// wide with two letters of its title to a line (seen beside the Lab, 2026-12-06). Where there is not room for a
// card that can be read it is now not shown while the panel is open; and beside a wide panel (the Experiments, the
// map) the card's right end with its cross lay under the panel, on a laptop too: it is now as wide as the room
// that panel leaves (decision 282). Here, at six widths, with the chronicle, the Experiments and the map open in
// turn and a card put up: the card is either not shown or at least 200 points wide, wholly on the screen, with
// no panel lying on its cross and its title not cut.
// Usage: node feedbeside.cjs <out dir>      (SIZES=1280x720 PANELS=tools)
const { open } = require('./h.cjs');
const SIZES = (process.env.SIZES || '844x390,900x600,1024x768,1180x700,1280x720,1440x900').split(',').map((s) => s.split('x').map(Number));
(async () => {
  const out = process.argv[2];
  let bad = 0;
  for (const size of SIZES) {
    const h = await open('webgl', '&fresh&noadapt&dsize=96&esize=96&eiter=40', size);
    const page = h.page, pause = (ms) => page.waitForTimeout(ms);
    await pause(5000);
    for (const panel of (process.env.PANELS || 'chronicle,tools,map').split(',')) {
    await page.evaluate((p) => { window.__panel = p; }, panel);
    const line = [];
    for (const mode of ['experiment', 'play']) {
      // (in Game mode the mission's briefing comes up first and is answered, as a player answers it)
      await page.evaluate((m) => { const g = __genesis; g.actions.setMode(m); g.setSpeed(0); }, mode);
      await pause(2500);
      await page.evaluate(() => { const g = __genesis; if (g.state.campaignCard === 'brief') g.actions.campaignBegin(); g.setSpeed(0); });
      await pause(800);
      await page.evaluate(() => { const g = __genesis; g.update({ panel: window.__panel || 'chronicle', campaignCard: '', quiz: null, crisis: null, stuck: null, feed: [{ key: 'check', kind: 'moment', title: 'A card of the feed, put up by the check', text: 'One line of what happened, long enough to be cut where the card is short.', year: 1, eventId: -1, until: performance.now() + 60000 }] }); });
      await pause(1500);
      const m = await page.evaluate(() => {
        const card = document.querySelector('[class*="feedCard"]');
        if (!card || card.getBoundingClientRect().width < 2 || getComputedStyle(card.parentElement).display === 'none') return null;
        const r = card.getBoundingClientRect(), b = card.querySelector('b');
        const on = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && card.contains(t); };
        // (the card takes no press of its own except on its buttons: what lies over it is asked of its cross)
        const cross = card.querySelector('button[class*="close"]'), cr = cross ? cross.getBoundingClientRect() : null;
        return { w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, titleRows: b ? Math.round(b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).lineHeight)) : 0, crossOk: cr ? on((cr.left + cr.right) / 2, (cr.top + cr.bottom) / 2) : false };
      });
      const faults = !m ? [] : [m.w < 200 ? `ONLY ${m.w} POINTS WIDE` : '', !m.inside ? 'RUNS OFF THE SCREEN' : '', m.titleRows > 3 ? `ITS TITLE TAKES ${m.titleRows} ROWS` : '', !m.crossOk ? 'SOMETHING LIES ON ITS CROSS' : ''].filter(Boolean);
      if (faults.length) { bad++; if (out) await page.screenshot({ path: `${out}/feedbeside-${size[0]}-${panel}-${mode}.png`, timeout: 120000 }).catch(() => {}); }
      line.push(`${mode}: ${!m ? 'not shown' : `${m.w} wide, from ${m.left} to ${m.right}${faults.length ? ': ' + faults.join('; ') : ''}`}`);
    }
    console.log(`${size.join('x').padEnd(9)} ${panel.padEnd(10)} ${line.join('    ')}`);
    }
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'A GREAT EVENT\'S CARD BESIDE A PANEL CAN BE READ, OR IS NOT SHOWN' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
