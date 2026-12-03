const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h, n] of [[1440, 900, 'desk'], [390, 844, 'phone']]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.addInitScript(() => { try { localStorage.setItem('genesis:welcomed', '1'); } catch {} setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) {} }, 200); });
    await p.goto('http://localhost:5207/?age=walls&webgl&noadapt', { timeout: 120000 });
    await p.waitForFunction(() => window.__genesis && window.__genesis.state.stats && !window.__genesis.state.opening && window.__genesis.state.ready, null, { timeout: 300000 });
    await wait(9000);
    await p.evaluate(() => { __genesis.scene.cam.setImmediate(0.6, 0.3, 2.5); setInterval(() => __genesis.update({ uiHidden: false }), 300); });
    await p.addStyleTag({ content: '[class*=hidden]{opacity:1 !important} [class*=hidden] *{pointer-events:auto !important}' });
    await p.keyboard.press('e'); await wait(2000);
    await p.screenshot({ path: `${process.argv[2]}/ages-${n}.png`, timeout: 120000 });
    console.log(n, await p.evaluate(() => document.querySelectorAll('svg[viewBox="0 0 200 60"]').length), await p.evaluate(() => document.documentElement.scrollWidth));
    await p.close();
  }
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
