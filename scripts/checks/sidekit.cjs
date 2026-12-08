// What the checks of one side panel share (memorypage.cjs has its own, older copy): a real press on a button of the
// panel found by what it says, a look at what the panel shows, and a verdict on that look. The panel is found by
// its heading.
//   const k = require('./sidekit.cjs').kit(page, 'On the ground', wrong);
exports.kit = (page, heading, wrong) => {
  const pause = (ms) => page.waitForTimeout(ms);
  const until = async (f, ms = 60000, arg) => { const t = Date.now(); for (;;) { const v = await page.evaluate(f, arg).catch(() => null); if (v) return v; if (Date.now() - t > ms) return null; await pause(500); } };
  // a real press: the button brought into view (up and down only), waited for until it stands still (a panel slides
  // in, and under a software renderer that takes seconds), and pressed where it is, if nothing lies on it.
  // `where` is 'panel' (the default) or 'page' (anywhere, for what stands outside the panel)
  const press = async (says, nth = 0, exact = true, where = 'panel') => {
    // (still means in the same place at three looks half a second apart: a sheet that slides up on a phone is drawn
    // in a few frames of a second each here, and two looks can fall into one frame)
    let last = null, same = 0;
    for (let k = 0; k < 50; k++) {
      const at = await page.evaluate(([says, nth, exact, where, heading]) => {
        const panel = where === 'page' ? document.body : [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === heading);
        if (!panel) return null;
        const b = [...panel.querySelectorAll('button, text')].filter((b) => { const t = (b.textContent || '').trim(); return exact ? t === says : t.startsWith(says); })[nth];
        if (!b) return null;
        b.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = b.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, top = document.elementFromPoint(x, y);
        return { x, y, onTop: !!top && (top === b || b.contains(top) || top.contains(b)), under: top ? (top.className && top.className.baseVal !== undefined ? top.tagName : (top.className || top.tagName)).toString().slice(0, 40) : 'nothing (off the screen)' };
      }, [says, nth, exact, where, heading]);
      if (!at) return { pressed: false, why: 'not there' };
      same = last && Math.abs(last.x - at.x) < 0.5 && Math.abs(last.y - at.y) < 0.5 ? same + 1 : 0;
      if (same >= 2) {
        if (!at.onTop) return { pressed: false, why: 'under ' + at.under };
        await page.mouse.click(at.x, at.y);
        return { pressed: true };
      }
      last = at; await pause(500);
    }
    return { pressed: false, why: 'never stood still' };
  };
  // what the panel shows: its place, what of it reaches past its sides, the words in it that should not be there
  const look = () => page.evaluate((heading) => {
    const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === heading);
    if (!panel) return null;
    const r = panel.getBoundingClientRect();
    const past = [];
    for (const el of panel.querySelectorAll('*')) {
      if (el.closest('svg') && el.tagName !== 'svg') continue;
      // (a box that scrolls sideways holds what is wider than it on purpose)
      let scrolls = false; for (let p = el.parentElement; p && p !== panel; p = p.parentElement) if (getComputedStyle(p).overflowX === 'auto' || getComputedStyle(p).overflowX === 'scroll') { scrolls = true; break; }
      if (scrolls) continue;
      const q = el.getBoundingClientRect();
      if (q.width < 2 || q.height < 2) continue;
      // (the heading's ribbon begins two points left of the panel's inside on purpose, and is cut off there)
      if (q.right > r.right + 3 || q.left < r.left - 3) past.push(`${el.tagName.toLowerCase()} "${(el.textContent || '').trim().slice(0, 30)}" (${Math.round(q.left)} to ${Math.round(q.right)}, the panel ${Math.round(r.left)} to ${Math.round(r.right)})`);
    }
    const text = panel.innerText || '';
    const odd = [...new Set(text.match(/[^\n]{0,30}(undefined|NaN|\[object|Infinity|null\b)[^\n]{0,20}/g) || [])];
    const scroll = panel.querySelector('[class*="_scroll_"]');
    return { at: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], inside: r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.top >= -1, past: [...new Set(past)].slice(0, 4), odd: odd.slice(0, 4), chars: text.length, sideways: scroll ? scroll.scrollWidth - scroll.clientWidth : 0, moved: panel.scrollLeft, pageSideways: document.documentElement.scrollWidth - innerWidth };
  }, heading);
  const judge = async (name) => {
    const l = await look();
    if (!l) { wrong(`${name}: THE PANEL IS NOT THERE`); return null; }
    if (!l.inside) wrong(`${name}: THE PANEL IS NOT WHOLLY ON THE SCREEN (${l.at.join(', ')})`);
    if (l.past.length) wrong(`${name}: REACHES PAST THE PANEL'S SIDES: ${l.past.join('; ')}`);
    if (l.sideways > 2 || l.moved > 1) wrong(`${name}: THE PANEL SCROLLS SIDEWAYS (${l.sideways}, moved ${l.moved})`);
    if (l.pageSideways > 2) wrong(`${name}: THE PAGE SCROLLS SIDEWAYS BY ${l.pageSideways}`);
    if (l.odd.length) wrong(`${name}: SAYS ${l.odd.map((x) => `"${x}"`).join(', ')}`);
    return l;
  };
  // a choice made in the first list of the panel (or the nth), as a visitor makes it
  const choose = (pick, nth = 0) => page.evaluate(([pick, nth, heading]) => {
    const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === heading);
    const sel = panel ? panel.querySelectorAll('select')[nth] : null; if (!sel) return null;
    const opts = [...sel.options].filter((o) => Number(o.value) >= 0);
    const o = pick === 'other' ? opts.find((o) => o.value !== sel.value) : opts[pick]; if (!o) return null;
    sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
    return { id: Number(o.value), name: (o.textContent || '').trim(), of: opts.length };
  }, [pick, nth, heading]);
  const dial = (v, nth = 0) => page.evaluate(([v, nth, heading]) => {
    const panel = [...document.querySelectorAll('[class*="_side_"]')].find((p) => p.querySelector('h2') && (p.querySelector('h2').textContent || '').trim() === heading);
    const i = panel ? panel.querySelectorAll('input[type="range"]')[nth] : null; if (!i) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, String(v)); i.dispatchEvent(new Event('input', { bubbles: true })); return true;
  }, [v, nth, heading]);
  return { pause, until, press, look, judge, choose, dial };
};
