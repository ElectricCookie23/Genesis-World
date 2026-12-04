// A long play of Game mode, answering every card, to see how the campaign paces itself: when each chapter is reached,
// how Insight rises and falls, how often crises come, and whether anything breaks.
// Usage: node playtest.cjs <out dir> [minutes, default 15] [seed]
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2], minutes = Number(process.argv[3] || 15), seed = process.argv[4] || 'amber-reef-101';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[error]', m.text().slice(0, 200)); });
  await p.goto(`http://localhost:5207/?seed=${seed}&webgl&noadapt&dsize=96&esize=96&eiter=30&notour`, { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet, null, { timeout: 300000 });
  await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (k.startsWith('genesis:campaign')) localStorage.removeItem(k); } catch {} });
  for (let i = 0; i < 60; i++) { const sk = await p.$('button:has-text("SKIP")'); if (sk) { await sk.click().catch(() => {}); break; } await wait(1000); }
  await p.waitForSelector('text=How do you want to explore', { timeout: 120000 });
  await p.click('text=Game mode');
  const t0 = Date.now(); let shots = 0, lastCh = -1;
  while (Date.now() - t0 < minutes * 60000) {
    await wait(5000);
    const r = await p.evaluate(() => {
      const g = window.__genesis, s = g.state, c = s.campaign, st = s.stats;
      const info = { t: 0, card: s.campaignCard, crisis: s.crisis ? s.crisis.title : '', ch: c ? c.chapter : -1, ins: c ? c.insight : 0, earned: c ? c.earned : 0, prog: c ? +c.progress.toFixed(2) : 0, note: c ? c.note : '', year: st ? Math.round(st.simYear) : 0, stage: st ? st.stage : '', species: st ? st.livingSpecies : 0, towns: st ? st.settlements : 0, health: st && st.health != null ? +st.health.toFixed(2) : null, speed: s.speedIndex, stars: c ? c.stars : [] };
      info.quiz = s.quiz ? s.quiz.q.id : ''; info.stuck = s.stuck ? s.stuck.tool : ''; info.req = c ? (c.requests || []).join(',') : ''; info.inst = c ? (c.instruments || []).join(',') : ''; info.score = c ? c.score : 0; info.banked = c ? (c.banked || []).join(',') : ''; info.papers = c ? (c.papers || []).length : 0; info.ox = st ? +(st.oxygen * 100).toFixed(1) : 0;
      if (s.quiz) { if (s.quiz.picked < 0) g.actions.campaignAnswer(Math.floor(Math.random() * s.quiz.q.options.length)); else g.actions.campaignDismiss(); }
      else if (s.stuck) { info.helped = s.stuck.tool; g.actions.campaignHelp(); window.__placeNudge = true; }
      else if (s.crisis) { const ok = s.crisis.options.map((o, i) => (o.cost <= c.insight ? i : -1)).filter((i) => i >= 0); const k = ok[Math.floor(Math.random() * ok.length)] ?? s.crisis.options.length - 1; info.answered = s.crisis.options[k].label; g.actions.campaignChoose(k); }
      else if (s.campaignCard === 'brief') g.actions.campaignBegin();
      else if (s.campaignCard === 'done') g.actions.campaignNext();
      // a player buys what they can afford, and now and then opens a panel a request asks for
      if (c && !s.crisis && !s.campaignCard && !s.quiz) {
        for (const id of ['survey', 'lab', 'kit', 'probes', 'forecast', 'seedbank', 'beacon']) if (!(c.instruments || []).includes(id)) { g.actions.campaignBuy(id); }
        if (c.paperPrice && c.insight >= c.paperPrice + 60) g.actions.campaignPublish();
        if (st && !st.history && st.skipTo == null && Math.random() < 0.1) { info.skipped = 1; g.actions.campaignSkip(); }
        const want = { graphs: 'graphs', chronicle: 'chronicle', system: 'system', microscope: 'microscope', section: 'section', map: 'map', tree: 'tree', ground: 'ground', peoples: 'peoples' };
        const r = (c.requests || []).find((id) => want[id]);
        if (r && Math.random() < 0.3 && !window.__placeNudge) g.update({ panel: want[r] });
        else if (s.panel !== 'none' && s.panel !== 'tools' && Math.random() < 0.5) g.update({ panel: 'none' });
        if ((c.requests || []).includes('cause') && s.events.length && Math.random() < 0.3) g.update({ whyEvent: s.events.length - 1 });
        else if (s.whyEvent >= 0) g.update({ whyEvent: -1 });
      }
      // as a player in a hurry would: as fast as the age allows
      const want = st && st.settlements > 0 ? 3 : 6;
      if (!s.crisis && !s.campaignCard && s.speedIndex !== want && st && st.skipTo == null) g.setSpeed(want);
      return info;
    });
    if (await p.evaluate(() => { const v = !!window.__placeNudge && window.__genesis.state.tool; window.__placeNudge = false; return v; })) { await p.mouse.click(640, 380); }
    r.t = Math.round((Date.now() - t0) / 1000);
    console.log(JSON.stringify(r));
    if (r.ch !== lastCh || r.card || r.crisis) { lastCh = r.ch; if (shots < 14) { await p.screenshot({ path: `${out}/p${String(shots++).padStart(2, '0')}-ch${r.ch}${r.crisis ? '-crisis' : r.card ? '-' + r.card : ''}.png` }).catch(() => {}); } }
  }
  await b.close().catch(() => {});
})();
