const { chromium } = require('playwright');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const sizes = [[1440, 860, 'desk'], [1024, 760, 'tablet']]; const _x = [[390,844,'phone'].slice(0,0)];
  for (const [w, h, n] of sizes) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.addInitScript(() => { try { localStorage.setItem('genesis:welcomed', '1'); } catch {} setInterval(() => { try { window.__genesis.scene.renderer.setSize(320, 190, false); } catch (e) {} }, 200); });
    await p.goto('http://localhost:5207/?age=fields&webgl&noadapt', { timeout: 120000 });
    await p.waitForFunction(() => window.__genesis && window.__genesis.state.stats && !window.__genesis.state.opening, null, { timeout: 300000 });
    await wait(9000);
    await p.evaluate(() => { __genesis.scene.cam.setImmediate(0.6, 0.3, 2.5); setInterval(() => __genesis.update({ uiHidden: false }), 300); });
    await p.addStyleTag({ content: '[class*=hidden]{opacity:1 !important} [class*=hidden] *{pointer-events:auto !important}' }); await wait(2500);
    await p.screenshot({ path: `${process.argv[2]}/dock-${n}.png`, timeout: 120000 });
    const r = await p.evaluate(() => [...document.querySelectorAll('[role=group]')].map((g) => { const b = g.getBoundingClientRect(); return `${g.getAttribute('aria-label')} ${b.left|0}-${b.right|0} y${b.top|0}-${b.bottom|0}`; }).join(' | ') + ` scrollW ${document.documentElement.scrollWidth}`);
    console.log(n, r);
    if (n === 'desk') { await p.click('text=More'); await wait(500); await p.screenshot({ path: `${process.argv[2]}/dock-more.png`, timeout: 120000 }); }
    await p.close();
  }
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
