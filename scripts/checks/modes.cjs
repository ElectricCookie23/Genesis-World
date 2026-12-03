// The modes, the side feed and the experiment tracker, in the page (node scripts/checks/modes.cjs <outdir>)
const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
  p.on('pageerror', (e) => console.log('[pe]', String(e).slice(0, 200)));
  await p.addInitScript(() => { setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) {} }, 200); });
  await p.goto('http://localhost:5207/?age=animals&webgl&noadapt', { timeout: 120000 });
  await p.waitForFunction(() => { const s = window.__genesis?.state; return s && !s.opening && s.stats?.simYear > 1e6; }, null, { timeout: 300000 });
  await wait(3000);
  const dir = process.argv[2];
  await p.screenshot({ path: `${dir}/modes-start.png`, timeout: 120000 });
  // choose Experiment mode by its card
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Experiment mode')).click());
  await wait(1500);
  await p.evaluate(() => setInterval(() => __genesis.update({ uiHidden: false }), 300));
  await p.addStyleTag({ content: '[class*=hidden]{opacity:1 !important} [class*=hidden] *{pointer-events:auto !important}' });
  // pick "Warm the world" and click the planet, as a player would
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Warm the world')).click());
  await wait(500);
  await p.mouse.click(720, 400);
  await wait(9000);
  // a great event, through the same queue the world's own use
  await p.evaluate(() => { const ev = __genesis.state.events.filter(Boolean).slice(-1)[0]; __genesis.toast({ ...ev, title: 'A test of the side feed', importance: 3, simYear: __genesis.state.stats.simYear }); });
  await wait(2500);
  await p.screenshot({ path: `${dir}/modes-experiment.png`, timeout: 120000 });
  // the mode list at the top left
  await p.evaluate(() => [...document.querySelectorAll('button[aria-haspopup=menu]')][0].click());
  await wait(600);
  await p.screenshot({ path: `${dir}/modes-switch.png`, clip: { x: 0, y: 0, width: 520, height: 330 }, timeout: 120000 });
  await p.keyboard.press('Escape');
  await p.evaluate(() => __genesis.update({ panel: 'graphs' })); await wait(1200);
  await p.screenshot({ path: `${dir}/modes-graphs.png`, timeout: 120000 });
  console.log(await p.evaluate(() => JSON.stringify({ mode: __genesis.state.mode, trials: __genesis.state.trials.map((t) => [t.tool, t.eventId, t.samples.length]), feed: __genesis.state.feed.length, title: document.title })));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
