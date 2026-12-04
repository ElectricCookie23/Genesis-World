// Game mode as a campaign: the briefing, the mission bar, Insight earned, a nudge paid for, a crisis, a chapter reached.
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  await p.goto('http://localhost:5207/?webgl&noadapt&dsize=128&esize=128&eiter=40&notour', { timeout: 120000 });
  await p.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet, null, { timeout: 300000 });
  const shot = async (name) => { await p.screenshot({ path: `${out}/${name}.png`, timeout: 240000 }).catch(() => {}); console.log(name, JSON.stringify(await p.evaluate(() => { const s = window.__genesis.state; return { card: s.campaignCard, crisis: s.crisis && s.crisis.title, c: s.campaign && { ch: s.campaign.chapter, ins: s.campaign.insight, prog: s.campaign.progress.toFixed(2) }, stage: s.stats && s.stats.stage, speed: s.speedIndex }; }))); };
  for (let i = 0; i < 60; i++) { const sk = await p.$('button:has-text("SKIP")'); if (sk) { await sk.click().catch(() => {}); break; } await wait(1000); }
  await p.waitForSelector('text=How do you want to explore', { timeout: 120000 });
  await p.click('text=Game mode');
  await wait(3000); await shot('01-brief');
  await p.click('text=Begin the mission'); await wait(2500); await shot('02-hud');
  // a nudge paid for: seed life
  await p.evaluate(() => window.__genesis.update({ panel: 'tools', tool: 'life' })); await wait(1500); await shot('03-nudges');
  await p.mouse.click(720, 430); await wait(2500); await shot('04-paid');
  await p.evaluate(() => window.__genesis.setSpeed(4)); await wait(15000); await shot('05-after');
  // a crisis, put by hand from a made-up ice age event
  await p.evaluate(() => { const g = window.__genesis; g.update({ campaignCard: '', crisis: { key: 'ice-age', eventId: 0, title: 'The ice is spreading', text: 'An ice age has begun.', options: [{ label: 'Warm the air', tool: 'heat', cost: 30, gain: 0, says: 'x' }, { label: 'Watch and learn', cost: 0, gain: 8, says: 'Ice ages end by themselves.' }] } }); });
  await wait(1500); await shot('06-crisis');
  await p.click('text=Watch and learn'); await wait(2000); await shot('07-after-crisis');
  await p.evaluate(() => window.__genesis.update({ panel: 'goals' })); await wait(1500); await shot('08-panel');
  await wait(25000); await shot('09-later');
  await b.close().catch(() => {});
})();
