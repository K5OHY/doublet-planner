// Checks in the real page (dist/index.html) that every jumper and design finder result gives the numbers it
// promised once it is clicked. Needs Playwright with Chromium. Run after ./build.sh: node tests/page.js
const { chromium } = require('playwright');
const page_url = 'file://' + require('path').resolve(__dirname, '../dist/index.html');
// [name, preset, fields to change, tool, narrower finder limits to keep the run short]
const small = { sAmax: 13, sBmax: 17, sFmin: 30, sFmax: 50 };
const CASES = [
  ['whip, choke', 'whip', {}, 'jumpers'],
  ['whip, line outside off', 'whip', { cm: 'off' }, 'jumpers'],
  ['whip, no choke', 'whip', { cm: 'none' }, 'jumpers'],
  ['whip, balun at feed', 'whip', { bloc: 'feed' }, 'jumpers'],
  ['whip, metres', 'whip', {}, 'jumpers', {}, 'm'],
  ['OCF 67 ft, balun at shack', 'ocf67', { bloc: 'shack' }, 'jumpers'],
  ['66 ft doublet', 'd66', {}, 'jumpers'],
  ['whip, length range', 'whip', {}, 'results', small],
  ['whip, length range, metres', 'whip', {}, 'results', small, 'm'],
  ['whip, line outside off, length range', 'whip', { cm: 'off' }, 'results', small],
  ['whip, balun at feed, length range', 'whip', { bloc: 'feed' }, 'results', small],
  ['44 ft doublet, length range', 'd44', {}, 'results', { sTmin: 40, sTmax: 70, sFmin: 40, sFmax: 80 }],
];
const summary = () => {
  const c = counts(EV[S.ratio], S.bands, S.tmax);
  return { swr: S.bands.map((b, i) => `${b.n} m: ${fswr(EV[S.ratio][i].worst)}`), ok: c.ok, pok: c.pok, loss: c.ok ? fdb(c.loss) : '–' };
};
async function runCase(browser, [name, preset, fields, tool, limits = {}, unit = 'ft']) {
  const page = await browser.newPage(); page.setDefaultTimeout(240000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(page_url);
  const load = () => page.evaluate(([id, f, u]) => { setUnit(u); applyPreset(id); for (const k in f) $(k).value = f[k]; clearTimeout(timer); computeAll(); }, [preset, fields, unit]);
  const read = () => page.evaluate(t => [...document.querySelectorAll(`#${t} button`)].map(b => ({
    swr: [...b.querySelectorAll('em')].map(e => e.title), meta: b.querySelector('.meta').textContent, spec: b.querySelector('.spec').textContent })), tool);
  await load();
  if (tool === 'jumpers') await page.waitForFunction(() => !$('jumpWait'));
  else {
    await page.evaluate(l => { for (const k in l) setLen(k, l[k]); $('fRange').checked = true; $('find').click(); }, limits);
    await page.waitForFunction(() => !$('find').disabled);
  }
  // the last results can still be settling after the wait text goes away
  await page.waitForFunction(t => document.querySelector(`#${t} button, #${t} p`), tool);
  const shown = await read(), bad = [];
  for (let i = 0; i < shown.length; i++) {
    const got = await page.evaluate(([t, i, src]) => {
      const keep = window.__btns || (window.__btns = [...document.querySelectorAll(`#${t} button`)]);
      keep[i].click(); clearTimeout(timer); computeAll();
      return new Function('return (' + src + ')()')();
    }, [tool, i, summary.toString()]);
    const m = shown[i].meta, want = { swr: shown[i].swr, ok: +/(\d+)\/\d+ bands/.exec(m)[1], pok: +/★ (\d+)/.exec(m)[1], loss: /avg line loss ([\d.]+ dB|–)/.exec(m)[1] };
    if (JSON.stringify(want) !== JSON.stringify(got)) bad.push(`${shown[i].spec}\n    promised ${JSON.stringify(want)}\n    applied  ${JSON.stringify(got)}`);
    await load();
  }
  await page.close();
  return { name, tool, n: shown.length, bad, errors, first: shown[0] && `${shown[0].spec}, ${shown[0].meta}` };
}
(async () => {
  const browser = await chromium.launch(), queue = CASES.slice(); let fails = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) {
      const r = await runCase(browser, queue.shift()), ok = !r.bad.length && !r.errors.length;
      if (!ok) fails++;
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.tool === 'jumpers' ? 'jumper helper' : 'design finder'}, ${r.name}: ${r.n} suggestions${r.first ? `, first: ${r.first}` : ''}`);
      [...r.bad, ...r.errors].forEach(b => console.log('  ' + b));
    }
  }));
  await browser.close();
  console.log(`\n${CASES.length - fails}/${CASES.length} passed`);
  process.exit(fails ? 1 : 0);
})();
