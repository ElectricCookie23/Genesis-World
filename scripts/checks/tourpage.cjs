// The guided tour, walked from first step to last in each of the three ways to play, at five screen sizes (a laptop,
// a phone, a small phone, a phone on its side, a tablet upright). The tour is the first thing a new visitor is shown
// and it points at the real interface, so it breaks whenever the interface moves and nobody sees it who has seen it
// once. At each step: the card is wholly on the screen and none of its text is cut; from the second step on there is
// a ring and the thing ringed is on the screen; the card does not lie on what it points at; the button that goes on
// is on top and a real press of it goes on. After the last step the tour is gone and time runs as it did before.
// Usage: node tourpage.cjs <out dir>      (SIZES=390x844,1280x720 for some sizes only)
const { open } = require('./h.cjs');
const SIZES = (process.env.SIZES || '1280x720,390x844,360x640,844x390,768x1024').split(',').map((s) => s.split('x').map(Number));
(async () => {
  const out = process.argv[2];
  let bad = 0;
  const wrong = (where, what) => { bad++; console.log(`   ${where}: ${what}`); };
  for (const size of SIZES) {
    const h = await open('webgl', '&noadapt&dsize=128&esize=128&eiter=60', size);
    await h.page.waitForTimeout(6000);
    for (const mode of ['play', 'experiment', 'watch']) {
      // (as the page does it on a first visit: the way to play is chosen, time is running, then the tour begins.
      // In Game mode the mission's first card is answered, as it cannot be while the tour is up.)
      await h.page.evaluate((m) => { const g = __genesis; g.actions.setMode(m); g.update({ panel: 'none' }); if (g.state.speedIndex === 0) g.setSpeed(4); }, mode);
      await h.page.waitForTimeout(1500);
      const before = await h.page.evaluate(() => { const g = __genesis, was = g.state.speedIndex; g.actions.startTour(); return was; });
      const name = `${size.join('x')} ${mode}`;
      let steps = 0, last = -1;
      const measure = () => h.page.evaluate(() => {
        const q = (s) => document.querySelector(s);
        const card = q('[class*="tourCard"]'), ring = q('[class*="tourRing"]');
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v)); };
        const next = card && card.querySelector('[class*="tourNext"]'), nb = box(next);
        const top = nb && document.elementFromPoint((nb[0] + nb[2]) / 2, (nb[1] + nb[3]) / 2);
        const cut = card ? [...card.querySelectorAll('h3, p, button')].filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 6).map((el) => el.tagName.toLowerCase()) : [];
        // (where the ring is going, from its own style: it glides there, and a page that draws a frame a second is
        // still on the way seconds later. In the units of the screen, whatever the interface's zoom.)
        const z = card && parseFloat(card.style.width) ? card.getBoundingClientRect().width / parseFloat(card.style.width) : 1;
        const px = (v) => parseFloat(v) * z;
        const going = ring ? [px(ring.style.left), px(ring.style.top), px(ring.style.left) + px(ring.style.width), px(ring.style.top) + px(ring.style.height)].map((v) => Math.round(v)) : null;
        return { step: __genesis.state.tour, speed: __genesis.state.speedIndex, title: card ? (card.querySelector('h3') || {}).textContent : '', card: box(card), ring: going, next: nb, nextOnTop: !!top && !!next && (top === next || next.contains(top)), dots: card ? card.querySelectorAll('[class*="tourDots"] i').length : 0, cut, W: innerWidth, H: innerHeight };
      });
      for (let guard = 0; guard < 14; guard++) {
        // (the card rises into its place, and where the page draws slowly that takes seconds: each step is measured
        // until two measurements running agree)
        let m = null;
        for (let tries = 0, was = ''; tries < 10; tries++) {
          await h.page.waitForTimeout(1400);
          m = await measure();
          const now = JSON.stringify([m.step, m.card, m.ring]);
          if (now === was) break;
          was = now;
        }
        if (m.step < 0) break;
        if (m.step === last) { wrong(name, `step ${m.step + 1} ("${m.title}"): A PRESS OF THE BUTTON DID NOT GO ON`); break; }
        last = m.step; steps = m.dots;
        const at = `step ${m.step + 1} of ${m.dots} ("${m.title}")`;
        if (!m.card) { wrong(name, `${at}: NO CARD`); break; }
        if (m.step === 0 && m.speed !== 0) wrong(name, `${at}: time is not stopped for the tour (speed ${m.speed})`);
        const [l, t, r, b] = m.card;
        if (l < 0 || t < 0 || r > m.W || b > m.H) wrong(name, `${at}: THE CARD RUNS OFF THE SCREEN (${m.card.join(',')} on ${m.W}x${m.H})`);
        if (m.cut.length) wrong(name, `${at}: text cut in ${m.cut.join(', ')}`);
        if (m.step > 0 && !m.ring) wrong(name, `${at}: POINTS AT NOTHING (what it names is not on the page)`);
        if (m.ring) {
          // (the ring is drawn six points outside the thing: a thing at the edge of the screen is whole, its ring not)
          const [rl, rt, rr, rb] = [m.ring[0] + 6, m.ring[1] + 6, m.ring[2] - 6, m.ring[3] - 6];
          if (rl < -2 || rt < -2 || rr > m.W + 2 || rb > m.H + 2) wrong(name, `${at}: what it points at is partly off the screen (${[rl, rt, rr, rb].join(',')})`);
          const ox = Math.min(r, rr) - Math.max(l, rl), oy = Math.min(b, rb) - Math.max(t, rt);
          // (a thing so tall that the card has no room over it, under it or beside it has its far end covered, and
          // that is allowed: up to four tenths of it)
          const ch = b - t, cw = r - l, noRoom = rt - 16 < ch && m.H - rb - 16 < ch && rl - 22 - cw < 16 && rr + 22 + cw > m.W - 16;
          if (ox > 2 && oy > 2 && noRoom && oy <= (rb - rt) * 0.4) console.log(`   ${name}: ${at}: no room beside it: the card covers ${oy} of its ${rb - rt} points`);
          else if (ox > 2 && oy > 2) wrong(name, `${at}: THE CARD LIES ON WHAT IT POINTS AT (${ox} by ${oy} of it; card ${m.card.join(',')}, thing ${[rl, rt, rr, rb].join(',')})`);
        }
        if (!m.next) { wrong(name, `${at}: no button to go on`); break; }
        if (!m.nextOnTop) wrong(name, `${at}: the button to go on is under something`);
        if (out && (m.step === 0 || !m.ring || mode === 'play')) await h.page.screenshot({ path: `${out}/tour-${size[0]}-${mode}-${m.step + 1}.png`, timeout: 120000 }).catch(() => {});
        if (size[0] < 500 || process.env.TOUCH) await h.page.touchscreen.tap((m.next[0] + m.next[2]) / 2, (m.next[1] + m.next[3]) / 2).catch(() => h.page.mouse.click((m.next[0] + m.next[2]) / 2, (m.next[1] + m.next[3]) / 2));
        else await h.page.mouse.click((m.next[0] + m.next[2]) / 2, (m.next[1] + m.next[3]) / 2);
      }
      await h.page.waitForTimeout(800);
      const after = await h.page.evaluate(() => ({ tour: __genesis.state.tour, speed: __genesis.state.speedIndex, card: !!document.querySelector('[class*="tourCard"]'), held: !!__genesis.state.campaignCard }));
      if (after.tour >= 0 || after.card) { wrong(name, 'THE TOUR DID NOT END'); await h.page.evaluate(() => __genesis.actions.endTour()); }
      // (in Game mode the mission's card comes up as the tour goes, and holds time itself)
      else if (after.speed !== before && !(mode === 'play' && after.held)) wrong(name, `time ran at speed ${before} before the tour and at ${after.speed} after it`);
      console.log(name.padEnd(22), `${last + 1} of ${steps} steps walked`);
      // (Game mode puts its mission card up once the tour is over: put it away for the next way to play)
      await h.page.evaluate(() => { const g = __genesis; if (g.state.campaignCard) g.update({ campaignCard: '' }); });
    }
    const errors = [...new Set(h.log)].filter((x) => !x.includes('ReadPixels'));
    if (errors.length) { bad++; console.log('   console:', errors.slice(0, 3).join(' | ')); }
    await h.browser.close();
  }
  console.log(bad === 0 ? 'THE TOUR CAN BE WALKED EVERYWHERE' : `${bad} THINGS WRONG`);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
