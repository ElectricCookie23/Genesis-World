// The page starts. The built site is served from its folder and opened as visitors open it (no "&skip": the title
// screen), in a headless browser on software WebGL2, four times:
//   1. a first visit, nothing in the browser's storage;
//   2. a visitor who has turned every switch of the settings the other way and chosen the other of every choice;
//   3. a visitor on a phone who presses a way of playing on the title screen, begins the mission, lets time run,
//      puts the page away (the world is kept then) and comes back: the world is there, no earlier than it was left;
//   4. that visitor again with every switch turned.
// Each time the planet must be there and the simulation must have reported within three minutes, and the page
// must have thrown nothing. It is the one thing the tests cannot see: on 7 December 2026 a stored switch was told
// to a simulation not yet made, and the page did not start for whoever had turned that switch off (decision 289).
// The build runs this before it publishes (.github/workflows/ci.yml): a page that does not start is not published.
// A browser that cannot be had or started, or that has no WebGL2, is not the page's fault: then this says so and
// passes.
// Usage: node smoke.cjs <folder of the built site, default dist>
const http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2] || 'dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.webmanifest': 'application/manifest+json' };
const SWITCHES = { 'genesis:slow': '0', 'genesis:countries': '0', 'genesis:uisounds': '0', 'genesis:pulse': '0', 'genesis:cb': '1', 'genesis:earth': '1', 'genesis:motion': '1', 'genesis:uiscale': '1.3', 'genesis:sound': '0', 'genesis:music': '0', 'genesis:quality': 'low', 'genesis:hints': '0', 'genesis:toured': '1', 'genesis:nowclosed': '1' };
(async () => {
  if (!fs.existsSync(path.join(dir, 'index.html'))) { console.log(`no built site in ${dir}`); process.exit(1); }
  const server = http.createServer((req, res) => {
    const file = path.join(dir, decodeURIComponent((req.url || '/').split('?')[0]).replace(/\/$/, '/index.html'));
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const port = server.address().port;
  let chromium, browser;
  try { ({ chromium } = require('playwright')); browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); }
  catch (e) { console.log(`NO BROWSER TO TRY THE PAGE IN (${String(e).split('\n')[0].slice(0, 140)}): the page was not tried`); server.close(); process.exit(0); }
  // (a browser without WebGL2 cannot show the page at all, whatever the page is)
  const can = await (async () => { const c = await browser.newContext(); const p = await c.newPage(); await p.goto(`http://127.0.0.1:${port}/favicon.ico`).catch(() => {}); const ok = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2')).catch(() => false); await c.close(); return ok; })();
  if (!can) { console.log('THIS BROWSER HAS NO WEBGL2: the page was not tried'); await browser.close().catch(() => {}); server.close(); process.exit(0); }
  let bad = 0;
  const url = `http://127.0.0.1:${port}/?seed=amber-reef-101&webgl&noadapt&dsize=96&esize=96&eiter=30`;
  // one visit: the page opened, waited for, and what it threw
  const visit = async (ctx, what) => {
    const page = await ctx.newPage();
    const thrown = [];
    page.on('pageerror', (e) => thrown.push(String(e).split('\n')[0].slice(0, 200)));
    const t0 = Date.now();
    await page.goto(url).catch((e) => thrown.push('the page could not be fetched: ' + String(e).slice(0, 120)));
    const up = await page.waitForFunction(() => window.__genesis && window.__genesis.scene && window.__genesis.scene.planet && window.__genesis.state.stats, null, { timeout: 180000 }).then(() => true).catch(() => false);
    const st = up ? await page.evaluate(() => { const s = window.__genesis.state; return { year: Math.round(s.stats.simYear), mode: s.mode, slow: s.slowOnEvents, chapter: s.campaign ? s.campaign.chapter : -1 }; }).catch(() => null) : null;
    console.log(`${what}: ${up ? `the page starts in ${Math.round((Date.now() - t0) / 1000)} s${st ? ` (year ${st.year.toLocaleString('en')}, mode "${st.mode}"${st.chapter >= 0 ? ', the mission at chapter ' + (st.chapter + 1) : ''}, slowing for great events ${st.slow ? 'on' : 'off'})` : ''}` : 'THE PAGE DOES NOT START'}${thrown.length ? '; THROWN: ' + thrown.slice(0, 2).join(' | ') : ''}`);
    if (!up || thrown.length) bad++;
    return page;
  };
  const turned = (ctx) => ctx.addInitScript((kv) => { try { for (const k in kv) localStorage.setItem(k, kv[k]); } catch { /* storage may be blocked */ } }, SWITCHES);
  try {
    // 1. a first visit
    let ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
    await (await visit(ctx, '1. a first visit')).close();
    await ctx.close();
    // 2. every switch turned
    ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
    await turned(ctx);
    await (await visit(ctx, '2. every switch of the settings turned')).close();
    await ctx.close();
    // 3. a visitor who comes back: a mission begun, time run, the page hidden, and opened again
    ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    let page = await visit(ctx, '3. a phone, the first time');
    // (the title screen is answered as a visitor answers it: by a press on a way of playing, the mission's)
    // (the opening film is counted in frames, and a machine that draws a frame in some seconds would show it for
    // minutes: it is skipped as a visitor skips it, by a press on "Skip", which comes two seconds in. The first
    // run of this check in the build waited two minutes for the film to end, in vain, and held a good page back.)
    const skip = await page.waitForFunction(() => { const s = window.__genesis.state; if (!s.opening) return 'over'; const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'Skip'); return b ? 'skip' : false; }, null, { timeout: 60000 }).then((x) => x.jsonValue()).catch(() => 'none');
    if (skip === 'skip') { const at = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'Skip'); const r = b.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; }).catch(() => null); if (at) await page.mouse.click(at.x, at.y); }
    const titled = await page.waitForFunction(() => !window.__genesis.state.opening && document.querySelectorAll('[class*="_titleMode_"]').length > 0, null, { timeout: 240000 }).then(() => true).catch(() => false);
    console.log(`   the opening: ${skip === 'skip' ? '"Skip" pressed' : skip === 'over' ? 'over by itself' : 'NO "Skip" WAS OFFERED'}; the title screen ${titled ? 'came' : 'DID NOT COME in four minutes'}`);
    await page.waitForTimeout(2500);
    const chosen = await page.evaluate(() => { const b = [...document.querySelectorAll('[class*="_titleMode_"]')]; const r = b.length ? b[0].getBoundingClientRect() : null; return r ? { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, n: b.length } : null; }).catch(() => null);
    if (chosen) await page.mouse.click(chosen.x, chosen.y);
    await page.waitForTimeout(1500);
    const mode = await page.evaluate(() => ({ mode: window.__genesis.state.mode, welcome: window.__genesis.state.welcome })).catch(() => null);
    console.log(`   the title screen: ${chosen ? `${chosen.n} ways of playing offered, the first pressed` : 'NO WAYS OF PLAYING OFFERED'}; the page is now in mode "${mode ? mode.mode : '?'}"${mode && mode.welcome ? ', THE TITLE SCREEN STILL UP' : ''}`);
    if (!chosen || !mode || mode.welcome || !mode.mode) bad++;
    const left = await page.evaluate(async () => {
      const g = window.__genesis; if (!g) return null;
      if (g.state.mode !== 'play') g.actions.setMode('play');
      g.update({ panel: 'none' });
      await new Promise((r) => setTimeout(r, 2500));
      if (g.state.campaignCard === 'brief') g.actions.campaignBegin();
      g.setSpeed(3);
      await new Promise((r) => setTimeout(r, 12000));
      g.setSpeed(0);
      await new Promise((r) => setTimeout(r, 2000));
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange'));
      await new Promise((r) => setTimeout(r, 6000));
      return { year: Math.round(g.state.stats.simYear), mission: !!localStorage.getItem('genesis:campaign:amber-reef-101') };
    }).catch(() => null);
    await page.close();
    page = await visit(ctx, `   the same phone again${left ? ` (it left at year ${left.year.toLocaleString('en')}${left.mission ? ', a mission begun' : ''})` : ''}`);
    // (the kept world is taken up a moment after the page is up)
    let back = -1;
    for (let k = 0; k < 30 && left && back < left.year; k++) { await page.waitForTimeout(1000); back = await page.evaluate(() => (window.__genesis && window.__genesis.state.stats ? Math.round(window.__genesis.state.stats.simYear) : -1)).catch(() => -1); }
    if (left) console.log(`   the world it kept: back at year ${back.toLocaleString('en')}`);
    if (left && back < left.year) { bad++; console.log('   THE WORLD CAME BACK EARLIER THAN IT WAS LEFT'); }
    // 4. and with every switch turned
    await page.evaluate((kv) => { for (const k in kv) localStorage.setItem(k, kv[k]); }, SWITCHES).catch(() => {});
    await page.close();
    await (await visit(ctx, '4. that phone again, every switch turned')).close();
    await ctx.close();
  } finally { await browser.close().catch(() => {}); server.close(); }
  console.log(bad === 0 ? 'THE PAGE STARTS' : `${bad} VISITS WENT WRONG`);
  process.exit(bad === 0 ? 0 : 1);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
