// The simulation's own arithmetic (src/shared/dmath.ts) must give the same bits in the browser as in node, which
// makes the ready-made ages and runs the tests: else one seed is two worlds (decision 301). The fingerprint of
// tests/dmathsums.ts is taken here in node and in the browser the checks use, and beside it the same fingerprint of
// the engine's own Math, which is what differed.
// Usage: node dmathpage.cjs        (no server needed)
const { build } = require('rolldown');
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..');
  const made = await build({ input: path.join(root, 'tests/dmathsums.ts'), write: false, logLevel: 'silent', output: { format: 'iife', name: 'dm' } });
  const code = made.output[0].code + '\n;';
  const own = (0, eval)(code + 'dm.sums()');
  // the same sums over the engine's own functions
  const engine = (0, eval)(code + 'dm.sums(Math)');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const there = await page.evaluate(code + 'dm.sums()');
  const thereEngine = await page.evaluate(code + 'dm.sums(Math)');
  const agent = await page.evaluate(() => navigator.userAgent);
  await browser.close();
  console.log(`node ${process.version} (V8 ${process.versions.v8}) and ${(/Chrome\/[\d.]+/.exec(agent) || [agent])[0]}`);
  let bad = 0, engineOff = [];
  for (const k of Object.keys(own)) {
    if (own[k] !== there[k]) { bad++; console.log(`   ${k}: THE SIMULATION'S OWN GIVES ${own[k]} IN NODE AND ${there[k]} IN THE BROWSER`); }
    if (engine[k] !== thereEngine[k]) engineOff.push(k);
  }
  console.log(`the engine's own Math differs between the two in ${engineOff.length} of ${Object.keys(own).length}${engineOff.length ? ' (' + engineOff.join(', ') + ')' : ''}`);
  console.log(bad === 0 ? 'THE SIMULATION\'S ARITHMETIC GIVES THE SAME BITS IN NODE AND IN THE BROWSER' : `${bad} THINGS WRONG`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
