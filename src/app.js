// ================= Data =================
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BANDS = [
  { n: '160', lo: 1.8, hi: 2.0 },
  { n: '80', lo: 3.5, hi: 4.0, pts: 5 },
  { n: '60', lo: 5.3305, hi: 5.4065 },
  { n: '40', lo: 7.0, hi: 7.3 },
  { n: '30', lo: 10.1, hi: 10.15 },
  { n: '20', lo: 14.0, hi: 14.35 },
  { n: '17', lo: 18.068, hi: 18.168 },
  { n: '15', lo: 21.0, hi: 21.45 },
  { n: '12', lo: 24.89, hi: 24.99 },
  { n: '10', lo: 28.0, hi: 29.7, pts: 5 },
];
BANDS.forEach(b => {
  const k = b.pts || 3;
  b.freqs = Array.from({ length: k }, (_, j) => (b.lo + (b.hi - b.lo) * j / (k - 1)) * 1e6);
  b.fc = (b.lo + b.hi) / 2 * 1e6;
});
const B80 = ['80', '60', '40', '30', '20', '17', '15', '12', '10'], B40 = ['40', '30', '20', '17', '15', '12', '10'], B20 = ['20', '17', '15', '12', '10'];
const P4 = ['40', '20', '15', '10'];
// matched loss dB/100 ft = k1*sqrt(fMHz) + k2*fMHz
const LINES = [
  { id: 'win450', name: '450 Ω window line', z0: 390, vf: 0.91, k1: 0.045, k2: 0.0012 },   // measured Z0 359-405 Ω and 0.33-0.41 dB/100 ft at 50 MHz dry (N7WS, Wireman 551-554)
  { id: 'win300', name: '300 Ω window line', z0: 300, vf: 0.88, k1: 0.07, k2: 0.001 },
  { id: 'tv300', name: '300 Ω flat twinlead', z0: 300, vf: 0.80, k1: 0.10, k2: 0.002 },
  { id: 'ow600', name: '600 Ω open-wire line', z0: 600, vf: 0.97, k1: 0.02, k2: 0.0005 },
  { id: 'rg8x', name: 'RG-8X coax', z0: 50, vf: 0.78, k1: 0.291, k2: 0.00787 },
  { id: 'rg58', name: 'RG-58 coax', z0: 50, vf: 0.66, k1: 0.33, k2: 0.0068 },
  { id: 'rg213', name: 'RG-213 coax', z0: 50, vf: 0.66, k1: 0.185, k2: 0.0015 },
  { id: 'lmr400', name: 'LMR-400 coax', z0: 50, vf: 0.85, k1: 0.1226, k2: 0.00025 },
  { id: 'custom', name: 'Custom line…', z0: 500, vf: 0.95, k1: 0.03, k2: 0 },
];
const lineById = id => LINES.find(L => L.id === id);
const lineLoss = (L, f) => { const m = f / 1e6; return L.k1 * Math.sqrt(m) + L.k2 * m; };
const TCLASSES = [{ max: 3, name: 'Rig ATU' }, { max: 10, name: 'Autotuner' }, { max: 32, name: 'Manual' }];
const RATIOS = [1, 4, 6];
const WHIP_R0 = 0.005, WHIP_R1 = 0.0015, TAIL_R = 0.0005;

// Presets. Lengths in feet. legs: center (t) or off-center (a, b).
const PRESETS = [
  { group: 'Ladder-line doublets', items: [
    { id: 'd44', name: '44 ft doublet', t: 44, ht: 35, flen: 52, ratio: 4, bands: B40, prio: P4, note: 'Short all-band doublet. Works best from 30 m up; on 40 m the SWR at the tuner is very high.' },
    { id: 'd66', name: '66 ft doublet', t: 66, ht: 35, flen: 45, ratio: 4, bands: B40, prio: P4, note: 'Half-wave on 40 m. Covers 40–10 m with a manual tuner.' },
    { id: 'd88', name: '88 ft doublet', t: 88, ht: 40, flen: 74, ratio: 4, bands: B80, prio: P4, note: 'The classic 80–10 m doublet.' },
    { id: 'd102', name: '102 ft doublet', t: 102, ht: 40, flen: 60, ratio: 4, bands: B80, prio: P4, note: 'G5RV-length top fed with ladder line all the way to the tuner.' },
    { id: 'd135', name: '135 ft doublet', t: 135, ht: 40, flen: 52.5, ratio: 4, bands: ['160', ...B80], prio: ['80', ...P4], note: 'Half-wave on 80 m; the W4RNL all-band doublet length.' },
    { id: 'v88', name: '88 ft inverted-V doublet', t: 88, ht: 40, droop: 30, flen: 74, ratio: 4, bands: B80, prio: P4, note: 'One center support, legs sloping down 30°.' },
    { id: 'v44', name: '44 ft inverted-V (portable)', t: 44, ht: 30, droop: 40, flen: 33, ratio: 4, bands: B40, prio: P4, note: 'Single-mast portable doublet.' },
  ] },
  { group: 'Classic designs', items: [
    { id: 'g5rv', name: 'G5RV (102 ft + 34 ft line + coax)', t: 102, ht: 40, flen: 34, ratio: 1, clen: 50, bands: B80, prio: P4, note: '102 ft top, 34 ft of 450 Ω line, then coax to the tuner through a 1:1 choke.' },
    { id: 'g5rvj', name: 'G5RV Junior (51 ft + 17 ft line + coax)', t: 51, ht: 35, flen: 17, ratio: 1, clen: 50, bands: B40, prio: P4, note: 'Half-size G5RV for 40–10 m.' },
    { id: 'zs6bkw', name: 'ZS6BKW (93 ft + 39.5 ft line + coax)', t: 93, ht: 40, flen: 39.5, ratio: 1, clen: 50, bands: B80, prio: P4, note: 'Optimized G5RV: low SWR on several bands without a tuner.' },
  ] },
  { group: 'Coax-fed', items: [
    { id: 'dip40', name: '40 m dipole on coax', t: 66, ht: 35, ftype: 'rg8x', flen: 50, ratio: 1, bloc: 'feed', bands: ['40', '15'], prio: ['40'], note: 'Resonant dipole with a 1:1 choke at the feed point. Also works on 15 m.' },
    { id: 'dip20', name: '20 m dipole on coax', t: 34, ht: 30, ftype: 'rg8x', flen: 50, ratio: 1, bloc: 'feed', bands: ['20'], prio: ['20'], note: 'Resonant 20 m dipole with a 1:1 choke at the feed point.' },
    { id: 'ocf135', name: 'OCF / Windom 135 ft (4:1 at feed)', a: 45, b: 90, ht: 35, ftype: 'rg8x', flen: 70, ratio: 4, bloc: 'feed', bands: B80, prio: ['80', ...P4], note: '33/67 split with a 4:1 balun at the feed point and coax down.' },
    { id: 'ocf67', name: 'OCF / Windom 67 ft (4:1 at feed)', a: 22, b: 45, ht: 30, ftype: 'rg8x', flen: 50, ratio: 4, bloc: 'feed', bands: B40, prio: P4, note: 'Half-size Windom for 40–10 m.' },
  ] },
  { group: 'Portable whips', items: [
    { id: 'whip', name: 'OCF whip dipole, 12 + 20 ft', a: 12, b: 17, tailB: 3, tailAngB: 90, whip: true, ht: 28, ground: '13,0.002', flen: 32.8, ratio: 4, cm: 'choke', fdrop: 27, bands: B40, prio: P4, aMax: 17, bMax: 17, note: 'Two 17 ft whips: one collapsed to 12 ft, the other full with 3 ft of wire hanging from the tip. 10 m of 450 Ω line drops 27 ft straight down, then runs level to a 4:1 current balun.' },
    { id: 'whip40', name: 'Whip dipole + 40 ft wire for 40 m', a: 17, b: 17, tailA: 3, tailAngA: 90, tailB: 40, tailAngB: 45, whip: true, ht: 28, ground: '13,0.002', flen: 32.8, ratio: 4, bands: ['40', '30', '20'], prio: ['40'], aMax: 17, bMax: 17, note: 'Both 17 ft whips full, 3 ft hanging on one side, a 40 ft wire sloped to a stake on the other.' },
    { id: 'whip34', name: 'Center-fed whip dipole, 2 × 17 ft', t: 34, whip: true, ht: 25, ground: '13,0.002', flen: 32.8, ratio: 4, bands: B20, prio: ['20', '15', '10'], note: 'Two 17 ft whips fully extended, center-fed with ladder line.' },
  ] },
];
const PRESET_BY_ID = Object.fromEntries(PRESETS.flatMap(g => g.items).map(p => [p.id, p]));
const DEFAULT_PRESET = 'd44';   // what a first-time visitor sees; saved setups are restored instead

// ================= Units =================
let UNIT = 'ft';
const toDisp = ft => UNIT === 'ft' ? ft : ft * FT;
const fromDisp = v => UNIT === 'ft' ? v : v / FT;
const roundDisp = v => UNIT === 'ft' ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;
function fmtL(ft, d) {
  const v = toDisp(ft);
  const dd = d ?? (UNIT === 'ft' ? (Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1) : 2);
  return v.toFixed(dd) + (UNIT === 'ft' ? ' ft' : ' m');
}
const getLen = id => fromDisp(+$(id).value || 0);
const setLen = (id, ft) => { $(id).value = roundDisp(toDisp(ft)); };
function setUnit(u) {
  if (u === UNIT) return;
  const vals = [...document.querySelectorAll('[data-len]')].map(el => [el, fromDisp(+el.value || 0)]);
  UNIT = u;
  vals.forEach(([el, ft]) => { el.value = roundDisp(toDisp(ft)); });
  document.querySelectorAll('.u').forEach(s => s.textContent = u);
  $('uft').setAttribute('aria-pressed', u === 'ft'); $('um').setAttribute('aria-pressed', u === 'm');
  schedule(true);
}
document.querySelectorAll('[data-len]').forEach(el => el.step = 'any');

// ================= Controls =================
PRESETS.forEach(g => {
  const og = document.createElement('optgroup'); og.label = g.group;
  g.items.forEach(p => { const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; og.appendChild(o); });
  $('preset').appendChild(og);
});
{ const o = document.createElement('option'); o.value = 'custom'; o.textContent = 'Your own design'; $('preset').prepend(o); }
LINES.forEach(L => { const o = document.createElement('option'); o.value = L.id; o.textContent = L.name; $('ftype').appendChild(o); });
BANDS.forEach(b => {
  const l = document.createElement('label'); l.className = 'chip';
  l.innerHTML = `<input type="checkbox" id="on${b.n}"><span>${b.n} m</span>`;
  $('bandChips').appendChild(l);
  const p = document.createElement('label'); p.className = 'chip prio';
  p.innerHTML = `<input type="checkbox" id="pr${b.n}"><span>★ ${b.n}</span>`;
  $('prioChips').appendChild(p);
  p.querySelector('input').addEventListener('change', ev => { if (ev.target.checked) $('on' + b.n).checked = true; markCustom(); schedule(); });
  l.querySelector('input').addEventListener('change', ev => { if (!ev.target.checked) $('pr' + b.n).checked = false; markCustom(); schedule(); });
});
let MODE = 'center', RATIO = 4;
function setMode(m) {
  MODE = m;
  $('mCenter').setAttribute('aria-pressed', m === 'center'); $('mOcf').setAttribute('aria-pressed', m === 'ocf');
  $('centerFields').hidden = m !== 'center'; $('ocfFields').hidden = m !== 'ocf';
  $('fCenter').hidden = m !== 'center'; $('fOcf').hidden = m !== 'ocf'; $('ocfTryField').hidden = m !== 'center';
}
function setRatio(r) { RATIO = r; document.querySelectorAll('[data-ratio]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ratio === r)); }

function readLine() {
  const L = lineById($('ftype').value);
  if (L.id !== 'custom') return L;
  const z0 = Math.min(1000, Math.max(25, +$('cz0').value || 500)), l10 = Math.max(0, +$('closs').value || 0.1);
  return { ...L, z0, k1: l10 / Math.sqrt(10), k2: 0, name: `${Math.round(z0)} Ω line` };
}
function readState() {
  const g = $('ground').value;
  const ground = g === 'free' ? { type: 'free' } : (() => { const [er, s] = g.split(',').map(Number); return { type: 'real', er, sigma: s }; })();
  const line = readLine();
  let a, b;
  if (MODE === 'center') { const t = Math.max(3, getLen('tlen') || 88); a = b = t / 2; }
  else { a = Math.max(1, getLen('legA') || 12); b = Math.max(1, getLen('legB') || 20); }
  const clen = Math.max(0, getLen('clen'));
  const whip = $('wire').value === 'whip';
  const bands = BANDS.filter(x => $('on' + x.n).checked).map(x => ({ ...x, prio: $('pr' + x.n).checked }));
  const geo = {
    a, b, ht: Math.max(2, getLen('ht') || 30), droop: +$('droop').value || 0, whip,
    radius: whip ? 0.0032 : (+$('wire').value) / 2000,
    tailA: Math.max(0, getLen('tailA')), tailB: Math.max(0, getLen('tailB')), tailAngA: +$('tailAngA').value, tailAngB: +$('tailAngB').value,
  };
  return {
    mode: MODE, geo, ground, line,
    flen: Math.max(0.5, getLen('flen') || 50), vf: Math.min(1, Math.max(0.4, +$('fvf').value || line.vf)),
    ratio: RATIO, bloc: $('bloc').value,
    coax: clen > 0 ? { line: lineById($('ctype').value), len: clen } : null,
    tmax: +$('tuner').value, pwr: Math.max(1, +$('pwr').value || 100), bands,
    cm: $('cm').value, fdrop: Math.max(0, getLen('fdrop')), clen,
  };
}

// ================= Geometry =================
// Antenna along the Y axis (broadside along X), feed point at y = 0. Lengths in feet in, metres out.
function buildGeom(g) {
  const H = g.ht * FT;
  function leg(len, tail, tailAng, side) {
    const pts = [], radii = [], d = g.droop * Math.PI / 180, L = len * FT;
    const dir = [0, side * Math.cos(d), -Math.sin(d)], n = g.whip ? 5 : 1;
    for (let i = 1; i <= n; i++) {
      pts.push([0, dir[1] * L * i / n, H + dir[2] * L * i / n]);
      radii.push(g.whip ? WHIP_R0 + (WHIP_R1 - WHIP_R0) * (i - 0.5) / n : g.radius);
    }
    if (tail > 0) {
      const ta = tailAng * Math.PI / 180, tl = tail * FT, tip = pts[pts.length - 1];
      pts.push([0, tip[1] + side * Math.cos(ta) * tl, tip[2] - Math.sin(ta) * tl]);
      radii.push(g.whip ? TAIL_R : g.radius);
    }
    return { pts, radii };
  }
  const A = leg(g.a, g.tailA, g.tailAngA, -1), B = leg(g.b, g.tailB, g.tailAngB, 1);
  return { pts: [...A.pts.slice().reverse(), [0, 0, H], ...B.pts], radii: [...A.radii.slice().reverse(), ...B.radii], feed: A.pts.length };
}
const isSimple = g => !g.whip && g.droop === 0 && !(g.tailA > 0) && !(g.tailB > 0);
const geoKey = (g, ground) => [g.a.toFixed(3), g.b.toFixed(3), g.ht, g.droop, g.whip ? 'w' : g.radius, g.tailA, g.tailAngA, g.tailB, g.tailAngB, ground.type, ground.er, ground.sigma].join('|');

// ================= Physics chain =================
// Feedline outside (common mode). FEED is set from the controls on every recompute.
// cm: 'off' = ideal balanced line, nothing on its outside; 'perfect' = line modelled, perfect choke at the balun;
// 'choke' = current balun (about 1 kΩ of common-mode choking) with coax beyond it; 'none' = no choking (voltage balun).
let FEED = { cm: 'off' };
const CHOKE_Z = [1000, 0], CM_RADIUS = 0.004, BRIDGE = 0.0125;
const feedKey = F => F.cm === 'off' ? 'off' : [F.cm, F.bloc, F.flen.toFixed(2), F.fdrop.toFixed(2), F.clen.toFixed(2)].join(',');
function feedFrom(s) { return { cm: s.cm, bloc: s.bloc, flen: s.flen, fdrop: s.fdrop, clen: s.clen }; }
const unit3 = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
// Antenna plus the feedline's outside as joined wires. Ports A->B on both sides of a short bridge; the line's
// outside attaches at the bridge centre. Returns null when the feed model adds nothing (plain antenna).
function feedSystem(g, F) {
  const G = buildGeom(g), P = G.pts[G.feed];
  let total = 0; for (let i = 0; i + 1 < G.pts.length; i++) total += Math.hypot(G.pts[i + 1][0] - G.pts[i][0], G.pts[i + 1][1] - G.pts[i][1], G.pts[i + 1][2] - G.pts[i][2]);
  const out = { G, total };
  if (F.cm === 'off' || (F.cm === 'perfect' && F.bloc === 'feed')) {
    out.wires = [{ pts: G.pts, radii: G.radii }];
    out.ports = [{ at: P, dir: unit3(G.pts[G.feed + 1].map((v, j) => v - P[j])) }];
    out.loads = []; out.split = false; return out;
  }
  const dA = unit3(G.pts[G.feed - 1].map((v, j) => v - P[j])), dB = unit3(G.pts[G.feed + 1].map((v, j) => v - P[j]));
  const PA = P.map((v, j) => v + BRIDGE * dA[j]), PB = P.map((v, j) => v + BRIDGE * dB[j]);
  const wires = [
    { pts: [...G.pts.slice(0, G.feed), PA], radii: G.radii.slice(0, G.feed) },
    { pts: [PA, P, PB], radii: [G.radii[G.feed - 1], G.radii[G.feed]] },
    { pts: [PB, ...G.pts.slice(G.feed + 1)], radii: G.radii.slice(G.feed) },
  ];
  const loads = [], zmin = 0.3;
  // route of the line's outside: straight down for the drop, then level, away from the antenna (+X)
  const L = F.flen * FT, drop = Math.min(F.fdrop * FT, L, Math.max(P[2] - zmin, 0));
  const route = [P];
  let top = P;
  if (F.bloc === 'feed') { top = [P[0], P[1], P[2] - 0.05]; route.push(top); if (F.cm === 'choke') loads.push({ at: top, z: CHOKE_Z }); }
  const zb = top[2] - Math.max(0, drop - (top === P ? 0 : 0.05));
  if (drop > 0.06) route.push([P[0], P[1], zb]);
  const hor = L - (P[2] - zb);
  if (hor > 0.06) route.push([P[0] + hor, P[1], zb]);
  const E = route[route.length - 1];
  wires.push({ pts: route, radii: route.slice(1).map(() => CM_RADIUS) });
  if (F.bloc === 'shack' && F.cm !== 'perfect') {
    // coax shield beyond the balun, to the radio: the coax run, or 3 ft when none is entered
    const cl = Math.max(F.clen, 3) * FT, h = Math.max(E[2], zmin);
    const sh = [E]; if (h !== E[2]) sh.push([E[0], E[1], h]); sh.push([E[0] + cl, E[1], h]);
    wires.push({ pts: sh, radii: sh.slice(1).map(() => 0.0035) });
    if (F.cm === 'choke') loads.push({ at: E, z: CHOKE_Z });
  }
  out.wires = wires; out.ports = [{ at: PA, dir: dB }, { at: PB, dir: dB }]; out.loads = loads; out.split = true;
  return out;
}
function solveSystem(f, g, ground, F) {
  const sys = feedSystem(g, F), lam = C0 / f;
  const sol = wiresSolve(f, sys.wires, ground, { dmax: Math.min(lam / 22, sys.total / 26), ports: sys.ports, loads: sys.loads });
  return { sys, sol };
}
// Impedance at the top of the feedline (differential), including the line's outside when modelled.
function systemZ(sol, split) {
  const Y = sol.Y;
  if (!split) { const y = Y[0][0], d = y[0] * y[0] + y[1] * y[1]; return [y[0] / d, -y[1] / d]; }
  const sr = Y[0][0][0] + Y[0][1][0] + Y[1][0][0] + Y[1][1][0], si = Y[0][0][1] + Y[0][1][1] + Y[1][0][1] + Y[1][1][1], d = sr * sr + si * si;
  return [4 * sr / d, -4 * si / d];
}
const zCache = new Map();
function antZ(f, g, ground, F = FEED) {
  const key = f + '|' + geoKey(g, ground) + '|' + feedKey(F);
  let z = zCache.get(key);
  if (!z) {
    if (F.cm !== 'off') { const { sys, sol } = solveSystem(f, g, ground, F); z = systemZ(sol, sys.split); }
    else if (isSimple(g)) z = ocfZ(f, g.a * FT, g.b * FT, g.radius, g.ht * FT, ground);
    else { const G = buildGeom(g); z = wireZ(f, G.pts, G.radii, G.feed, ground); }
    zCache.set(key, z); if (zCache.size > 150000) zCache.clear();
  }
  return z;
}
// Fast stand-in used to pre-rank finder candidates: same legs, straight and flat, uniform radius.
function antZfast(f, g, ground) {
  const flat = { ...g, whip: false, droop: 0, tailA: 0, tailB: 0, radius: g.whip ? 0.0032 : g.radius, a: g.a + g.tailA * 0.75, b: g.b + g.tailB * 0.75 };
  return antZ(f, flat, ground, { cm: 'off' });
}
// ---- Impedance against feedline length.
// The line's outside is part of the antenna, so a different line length can mean a different impedance at the top
// of the line. It does not when nothing of the outside is connected, or when both sides of the antenna are the
// same: then no common-mode current flows, whatever the length.
const sameSides = g => Math.abs(g.a - g.b) < 1e-6 && g.tailA === g.tailB && (!(g.tailA > 0) || g.tailAngA === g.tailAngB);
const lengthMatters = (g, F) => F.cm !== 'off' && !(F.cm === 'perfect' && F.bloc === 'feed') && !sameSides(g);
const bandZ = (g, ground, F, bands) => bands.map(b => b.freqs.map(f => antZ(f, g, ground, F)));
const lenCache = new Map();
const lenBase = (g, ground, F, bands) => geoKey(g, ground) + '|' + feedKey({ ...F, flen: 0 }) + '|' + bands.map(b => b.n + ':' + b.freqs.join(',')).join(';');
function solveLen(base, g, ground, F, bands, L) {
  const key = base + '|' + L;
  let z = lenCache.get(key);
  if (!z) { if (lenCache.size > 3000) lenCache.clear(); z = bandZ(g, ground, { ...F, flen: L }, bands); lenCache.set(key, z); }
  return z;
}
// known: [[length, impedances], ...] sorted by length. Interpolates between solved lengths, on the nearest pair or
// (cubic) the nearest four. Good for ranking lengths; anything shown as a result is solved at its own length.
function lenInterp(known, cubic) {
  return (i, L) => {
    if (L <= known[0][0]) return known[0][1][i];
    if (L >= known[known.length - 1][0]) return known[known.length - 1][1][i];
    let k = 0; while (known[k + 1][0] <= L) k++;
    const lo = cubic ? Math.max(0, Math.min(k - 1, known.length - 4)) : k, pts = known.slice(lo, lo + (cubic ? 4 : 2));
    const w = pts.map((p, m) => pts.reduce((v, q, n) => n === m ? v : v * (L - q[0]) / (p[0] - q[0]), 1));
    return known[k][1][i].map((_, m) => [0, 1].map(c => pts.reduce((v, p, n) => v + w[n] * p[1][i][m][c], 0)));
  };
}
// The length a field holds once L is written to it. Suggestions are worked out at this length, so that applying
// one gives the same numbers.
const asEntered = L => fromDisp(roundDisp(toDisp(L)));
// Picks the best entries of a list scored on interpolated impedances. Each is solved at its own length before it
// is accepted; one that turns out worse goes back in the list at its true score.
function pickSolved(list, { solve, apart, minScore = -Infinity, max, alive = () => true }, done) {
  list = list.slice().sort((p, q) => q.score - p.score);
  const picked = [];
  const tick = () => {
    if (!alive()) return;
    const t0 = performance.now();
    while (picked.length < max && list.length && performance.now() - t0 < 30) {
      let r = list.shift();
      if (r.score <= minScore) { list = []; break; }
      if (!picked.every(o => apart(o, r))) continue;
      if (!r.solved) r = { ...solve(r), solved: true };
      if (r.score <= minScore) continue;
      if (!list.length || r.score >= list[0].score - 2) picked.push(r);
      else { let k = list.findIndex(q => q.score < r.score); list.splice(k < 0 ? list.length : k, 0, r); }
    }
    if (picked.length < max && list.length) setTimeout(tick, 0);
    else done(picked.sort((p, q) => q.score - p.score));
  };
  tick();
}
// The balun is an ideal transformer: its loss is left out because there is no measured data to base it on.
// antenna -> (balun at feed) -> feedline -> (balun at shack) -> coax -> tuner
function chain(za, f, s, flen, ratio) {
  const L = s.line, out = { zBal: null, lineDb: 0, coaxDb: 0, swrLine: 1 };
  let z = za;
  if (s.bloc === 'feed') {
    out.zBal = za; z = [za[0] / ratio, za[1] / ratio];
    const r1 = lineXform(z, L.z0, flen * FT, s.vf, lineLoss(L, f), f); z = r1.Z; out.lineDb = r1.lossDb; out.swrLine = r1.swrLine;
  } else {
    const r1 = lineXform(z, L.z0, flen * FT, s.vf, lineLoss(L, f), f); out.lineDb = r1.lossDb; out.swrLine = r1.swrLine;
    out.zBal = r1.Z; z = [r1.Z[0] / ratio, r1.Z[1] / ratio];
  }
  if (s.coax) { const r2 = lineXform(z, 50, s.coax.len * FT, s.coax.line.vf, lineLoss(s.coax.line, f), f); z = r2.Z; out.coaxDb = r2.lossDb; }
  out.zt = z; out.loss = out.lineDb + out.coaxDb;
  return out;
}
function evalBand(band, zs, s, flen, ratio) {
  let worst = 0, loss = 0;
  band.freqs.forEach((f, i) => {
    const c = chain(zs[i], f, s, flen, ratio), sw = swrRef(c.zt, 50);
    if (sw > worst) worst = sw;
    if (c.loss > loss) loss = c.loss;
  });
  return { worst, loss };
}
const fswr = v => v >= 99 ? '>99:1' : v.toFixed(v < 10 ? 1 : 0) + ':1';
const fz = z => { const f = v => Math.abs(v) < 100 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v)).toLocaleString(); return `${f(z[0])} ${z[1] < 0 ? '−' : '+'} j${f(z[1])}`; };
const fdb = d => d < 0.05 ? '0.0 dB' : d.toFixed(d < 10 ? 1 : 0) + ' dB';

// ================= Colors =================
let C = {};
function readColors() {
  const cs = getComputedStyle(document.documentElement);
  ['ok', 'mid', 'warn', 'bad', 'off', 'ink', 'muted', 'line', 'accent', 'accent-soft', 'panel', 'sunk', 'copper', 'sky', 'mono'].forEach(k => C[k] = cs.getPropertyValue('--' + k).trim());
}
const statusColor = (w, tmax) => w <= 3 ? C.ok : w <= tmax ? C.mid : w <= 32 ? C.warn : C.bad;
const statusClass = (w, tmax) => w <= tmax ? 'ok' : w <= 32 ? 'warn' : 'bad';

// ================= Main compute =================
let S, ZS, EV = {}, mapData, timer, sweepJob = 0;
function schedule(now) { clearTimeout(timer); $('busy').hidden = false; timer = setTimeout(computeAll, now ? 0 : 160); }
function computeAll() {
  lenJob++;   // stops background work for the previous settings
  S = readState();
  FEED = feedFrom(S);
  ZS = S.bands.map(b => b.freqs.map(f => antZ(f, S.geo, S.ground)));
  EV = {};
  for (const r of RATIOS) EV[r] = S.bands.map((b, i) => evalBand(b, ZS[i], S, S.flen, r));
  const g = S.geo;
  { const d = UNIT === 'ft' ? 1 : 2, tA = g.tailA || 0, tB = g.tailB || 0, sA = g.a + tA, sB = g.b + tB;
    const side = (x, t) => t ? `${fmtL(x, d)} + ${fmtL(t, d)} end wire = ${fmtL(x + t, d)}` : fmtL(x, d);
    $('legHint').textContent = S.mode === 'center'
      ? `${fmtL(g.a, d)} per leg${tA || tB ? ` · with end wires: ${fmtL(sA, d)} / ${fmtL(sB, d)}` : ''}`
      : (tA || tB) ? `Short side ${side(g.a, tA)} · long side ${side(g.b, tB)} · ${fmtL(sA + sB, d)} in all`
      : `${fmtL(g.a + g.b, d)} of element · feed ${Math.round(g.a / (g.a + g.b) * 100)}% from one end`; }
  $('htLbl').firstChild.textContent = g.droop ? 'Apex height, ' : 'Feed point height, ';
  $('customLine').hidden = $('ftype').value !== 'custom';
  $('tailSum').textContent = (g.tailA || g.tailB) ? `${g.tailA ? fmtL(g.tailA) : '–'} / ${g.tailB ? fmtL(g.tailB) : '–'}` : 'none';
  renderWarnings(); renderDiagram(); renderVerdict(); renderBoard(); renderJumpers(); renderMap(); startLenJob(); renderCut(); renderTable(); renderPattern(); save();
  renderSWR(true); startSweep();
  $('busy').hidden = true;
}
function renderWarnings() {
  const G = buildGeom(S.geo), low = Math.min(...G.pts.map(p => p[2])), w = [];
  if (low < 0.3) w.push(`An end wire reaches the ground (lowest point ${fmtL(Math.max(0, low / FT))}). Raise the antenna or shorten that wire.`);
  else if (low < 1.2 && (S.geo.tailA || S.geo.tailB || S.geo.droop)) w.push(`The lowest point is only ${fmtL(low / FT)} above ground; results there are less certain.`);
  if (S.line.z0 === 50 && S.bloc === 'shack') w.push('Coax as the main feedline with the balun at the shack end: the coax runs at high SWR. For coax feed, set the balun at the antenna feed point.');
  $('warnbar').hidden = !w.length; $('warnbar').textContent = w.join(' ');
}
function counts(ev, bands, tmax) {
  let ok = 0, pok = 0, pn = 0, loss = 0, nOk = 0;
  ev.forEach((e, i) => { const m = e.worst <= tmax; if (m) { ok++; loss += e.loss; nOk++; } if (bands[i].prio) { pn++; if (m) pok++; } });
  return { ok, pok, pn, n: ev.length, loss: nOk ? loss / nOk : 0 };
}
function tunerName() { return $('tuner').selectedOptions[0].textContent.replace(/ \(.*/, '').toLowerCase(); }
function renderVerdict() {
  const ev = EV[S.ratio], c = counts(ev, S.bands, S.tmax), tn = tunerName();
  if (c.pn) { $('vBig').innerHTML = `${c.pok}<small> / ${c.pn}</small>`; $('vBigLbl').textContent = '★ priority bands your tuner can match'; }
  else { $('vBig').innerHTML = c.n ? `${c.ok}<small> / ${c.n}</small>` : '–'; $('vBigLbl').textContent = 'bands your tuner can match'; }
  $('vAll').textContent = c.n ? `${c.ok} of ${c.n}` : '–';
  $('vLoss').textContent = c.ok ? fdb(c.loss) : '–';
  const miss = S.bands.filter((b, i) => ev[i].worst > S.tmax);
  const lossy = S.bands.filter((b, i) => ev[i].worst <= S.tmax && ev[i].loss > 6).map(b => b.n + ' m');
  const missP = miss.filter(b => b.prio).map(b => b.n + ' m'), missO = miss.filter(b => !b.prio).map(b => b.n + ' m');
  let t;
  if (!c.n) t = 'Pick at least one band.';
  else if (!miss.length) t = `<strong>Every selected band tunes</strong> with your ${tn}.`;
  else if (!missP.length) t = `<strong>All ★ bands tune</strong> with your ${tn}. Out of range: ${missO.join(', ')}.`;
  else t = `<strong>${missP.join(', ')}</strong> ${missP.length > 1 ? 'are' : 'is'} out of range for your ${tn}${missO.length ? `, plus ${missO.join(', ')}` : ''}. Try another balun, a jumper or the design finder.`;
  if (lossy.length) t += ` <strong>${lossy.join(', ')}</strong> tune${lossy.length > 1 ? '' : 's'} but lose${lossy.length > 1 ? '' : 's'} over 6 dB in the line.`;
  $('vText').innerHTML = t;
  const cmp = $('compare'); cmp.innerHTML = '';
  const ks = RATIOS.map(r => ({ r, k: counts(EV[r], S.bands, S.tmax) }));
  ks.forEach(({ r, k }) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'cmpbtn'; btn.setAttribute('aria-pressed', r === S.ratio);
    btn.innerHTML = `<b>${r}:1 balun</b><span>${k.pn ? `★ ${k.pok}/${k.pn} · ` : ''}${k.ok}/${k.n} bands · ${k.ok ? fdb(k.loss) : '–'} avg line loss${r === S.ratio ? ' · in use' : ''}</span>`;
    btn.addEventListener('click', () => { setRatio(r); markCustom(); schedule(true); });
    cmp.appendChild(btn);
  });
  const best = ks.slice().sort((x, y) => (y.k.pok - x.k.pok) || (y.k.ok - x.k.ok) || (x.k.loss - y.k.loss))[0];
  const note = document.createElement('p'); note.className = 'vtext'; note.style.alignSelf = 'center';
  note.textContent = best.r === S.ratio ? `The ${S.ratio}:1 is the best ratio for this design.` : `A ${best.r}:1 balun covers more for this design.`;
  cmp.appendChild(note);
}
function renderBoard() {
  const bd = $('board'); bd.innerHTML = '';
  S.bands.forEach((b, i) => {
    const e = EV[S.ratio][i], cls = statusClass(e.worst, S.tmax);
    const t = document.createElement('div'); t.className = 'tile ' + cls;
    const pills = TCLASSES.map(tc => `<i class="${e.worst <= tc.max ? 'y' : ''} ${tc.max === S.tmax ? 'me' : ''}" title="${tc.name} (${tc.max}:1)">${e.worst <= tc.max ? '✓' : '✕'} ${tc.name}</i>`).join('');
    const ms = MEAS ? measWorst(b) : null;
    const rng = [0.97, 1.03].map(k => evalBand(b, ZS[i], { ...S, vf: S.vf * k }, S.flen, S.ratio).worst), lo = Math.min(e.worst, ...rng), hi = Math.max(e.worst, ...rng);
    t.innerHTML = `<div class="hd"><span class="bn">${b.prio ? '★' : ''}${b.n} m</span><span class="sw">${fswr(e.worst)}</span></div>
      <span class="fr">${b.lo.toFixed(3)}–${b.hi.toFixed(3)} MHz</span>
      <span class="fr" title="Worst SWR if the line's velocity factor is 3% lower or higher (wet or different line)">VF ±3%: ${fswr(lo)} to ${fswr(hi)}</span>
      <div class="tuners">${pills}</div>
      <span class="ls">${e.worst <= S.tmax ? `Line loss <b>${fdb(e.loss)}</b>` : `Needs about ${Math.ceil(Math.min(e.worst, 999))}:1 tuner range`}</span>
      ${ms ? `<span class="ms">Measured ${fswr(ms)}</span>` : ''}`;
    bd.appendChild(t);
  });
}

// ================= Jumper helper =================
// avgLoss covers the bands the tuner can match, as in the summary at the top. The score counts every band's loss.
function scoreOf(ev, bands, tmax) {
  let ok = 0, pok = 0, pen = 0, loss = 0, okLoss = 0, pworst = 0, worst = 0;
  ev.forEach((e, i) => {
    const p = bands[i].prio;
    if (e.worst <= tmax) { ok++; okLoss += e.loss; if (p) pok++; }
    pen += (p ? 3 : 1) * 20 * Math.log10(Math.min(e.worst, 1e4)); loss += e.loss;
    worst = Math.max(worst, e.worst); if (p) pworst = Math.max(pworst, e.worst);
  });
  return { ok, pok, pworst, worst, avgLoss: ok ? okLoss / ok : null, score: 1e5 * pok + 1e3 * ok - pen - 10 * loss };
}
const JUMP_MAX = 40;
function jumperSamples() {
  const xs = []; for (let L = Math.max(1, Math.floor(S.flen)); L <= Math.ceil(S.flen + JUMP_MAX); L++) xs.push(L);
  return xs;
}
// With no zAt yet, the lengths are still being solved in the background (startLenJob calls back when they are ready).
function renderJumpers(zAt) {
  const box = $('jumpers');
  if (!S.bands.length) { box.innerHTML = ''; return; }
  $('jumpCard').hidden = false;
  if (!zAt) {
    if (lengthMatters(S.geo, FEED)) { box.innerHTML = '<p class="sub" id="jumpWait" style="margin:0">Solving the antenna at each line length…</p>'; return; }
    zAt = i => ZS[i];
  }
  const s = S, F = FEED, ratio = S.ratio, job = lenJob, base = scoreOf(EV[ratio], s.bands, s.tmax);
  const st = UNIT === 'ft' ? 0.5 : 0.1 / FT, list = [];
  for (let j = st; j <= JUMP_MAX + 1e-9; j += st) {
    const L = asEntered(s.flen + j);
    list.push({ j, L, ...scoreOf(s.bands.map((b, i) => evalBand(b, zAt(i, L), s, L, ratio)), s.bands, s.tmax) });
  }
  pickSolved(list, {
    solve: r => {
      const zs = bandZ(s.geo, s.ground, { ...F, flen: r.L }, s.bands), ev = s.bands.map((b, i) => evalBand(b, zs[i], s, r.L, ratio));
      return { j: r.j, L: r.L, ev, ...scoreOf(ev, s.bands, s.tmax) };
    },
    apart: (o, r) => Math.abs(o.j - r.j) > 2.5, minScore: base.score + 1, max: 3, alive: () => job === lenJob,
  }, picked => showJumpers(picked, base));
}
function showJumpers(picked, base) {
  const box = $('jumpers'); box.innerHTML = '';
  if (!picked.length) { box.innerHTML = `<p class="sub" style="margin:0">${base.ok === S.bands.length ? 'Every selected band already tunes. No jumper needed.' : 'No jumper up to ' + fmtL(JUMP_MAX) + ' improves this setup. Try the other balun ratios or the design finder.'}</p>`; return; }
  const pn = S.bands.filter(b => b.prio).length;
  picked.forEach(r => {
    const fixed = S.bands.filter((b, i) => EV[S.ratio][i].worst > S.tmax && r.ev[i].worst <= S.tmax).map(b => b.n);
    const broke = S.bands.filter((b, i) => EV[S.ratio][i].worst <= S.tmax && r.ev[i].worst > S.tmax).map(b => b.n);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'res';
    btn.innerHTML = `<span class="rk">+</span>
      <span class="spec">${fmtL(r.j, UNIT === 'ft' ? 1 : 2)} jumper<small>total line ${fmtL(r.L)}</small></span>
      <span class="meta">${pn ? `★ ${r.pok}/${pn} · ` : ''}${r.ok}/${S.bands.length} bands · worst ${fswr(r.worst)} · avg line loss ${r.avgLoss == null ? '–' : fdb(r.avgLoss)}${fixed.length ? ` · fixes ${fixed.join(', ')} m` : ''}${broke.length ? ` · loses ${broke.join(', ')} m` : ''}</span>
      <span class="bands">${chipsHtml(r.ev, S)}</span>`;
    btn.addEventListener('click', () => { setLen('flen', r.L); markCustom(); schedule(true); });
    box.appendChild(btn);
  });
}
function chipsHtml(ev, s) {
  return s.bands.map((b, j) => `<em style="background:${statusColor(ev[j].worst, s.tmax)};${b.prio ? 'outline:1.5px solid var(--ink);' : ''}${ev[j].worst > 3 && ev[j].worst <= s.tmax ? 'color:var(--ink)' : ''}" title="${b.n} m: ${fswr(ev[j].worst)}">${b.n}</em>`).join('');
}

// ================= Diagram =================
function renderDiagram() {
  const G = buildGeom(S.geo), W = 820, H = 340, gy = 306, top = 58, mx = 70;
  const ys = G.pts.map(p => p[1]), zs = G.pts.map(p => p[2]);
  const ymin = Math.min(...ys), ymax = Math.max(...ys), zmax = Math.max(...zs);
  const sc = Math.min((W - 2 * mx) / Math.max(ymax - ymin, 1), (gy - top) / Math.max(zmax, 1));
  const cx = W / 2 - (ymin + ymax) / 2 * sc;
  const X = y => cx + y * sc, Y = z => gy - z * sc;
  const fx = X(0), fyy = Y(S.geo.ht * FT), ladder = S.line.z0 !== 50, whip = S.geo.whip;
  const mono = 'font-family="var(--mono)"';
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Side view of the antenna drawn to scale">
  <defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="var(--line)" stroke-width="2"/></pattern>
  <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9z" fill="var(--muted)"/></marker></defs>
  <rect x="0" y="${gy}" width="${W}" height="${H - gy}" fill="url(#hatch)"/><line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="var(--muted)" stroke-width="1.5"/>`;
  // supports: mast at the feed; end poles for flat wire antennas
  s += `<line x1="${fx}" y1="${gy}" x2="${fx}" y2="${fyy + 9}" stroke="var(--muted)" stroke-width="${whip ? 5 : 3}" stroke-linecap="round"/>`;
  if (!whip && S.geo.droop === 0) {
    [G.pts[0], G.pts[G.pts.length - 1]].forEach(p => { if (p[2] > 1) s += `<line x1="${X(p[1]) + (p[1] < 0 ? -10 : 10)}" y1="${gy}" x2="${X(p[1]) + (p[1] < 0 ? -10 : 10)}" y2="${Y(p[2]) - 6}" stroke="var(--off)" stroke-width="3" stroke-linecap="round"/>`; });
  }
  // element
  for (let i = 0; i + 1 < G.pts.length; i++) {
    const p = G.pts[i], q = G.pts[i + 1], r = G.radii[i];
    const w = r >= 0.0015 && whip ? 2 + (r - 0.0015) / (0.005 - 0.0015) * 3.5 : (r < 0.001 && whip ? 1.6 : 2.6);
    s += `<line x1="${X(p[1]).toFixed(1)}" y1="${Y(p[2]).toFixed(1)}" x2="${X(q[1]).toFixed(1)}" y2="${Y(q[2]).toFixed(1)}" stroke="${r < 0.001 && whip ? 'var(--ink)' : 'var(--copper)'}" stroke-width="${w.toFixed(1)}" stroke-linecap="round"/>`;
  }
  // end stakes for sloped tails
  [[G.pts[0], S.geo.tailA, S.geo.tailAngA], [G.pts[G.pts.length - 1], S.geo.tailB, S.geo.tailAngB]].forEach(([p, tl, ang]) => {
    if (tl > 0 && ang === 45) s += `<line x1="${X(p[1])}" y1="${Y(p[2])}" x2="${X(p[1]) + (p[1] < 0 ? -1 : 1) * Math.min(p[2] * sc, 40)}" y2="${gy}" stroke="var(--muted)" stroke-dasharray="3 3"/>`;
  });
  s += `<rect x="${fx - 9}" y="${fyy - 7}" width="18" height="14" rx="3" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"/>`;
  // labels: leg lengths along each leg
  const legLabel = (len, sideSign) => {
    const d = S.geo.droop * Math.PI / 180, L = len * FT * 0.5;
    const yy = sideSign * Math.cos(d) * L, zz = S.geo.ht * FT - Math.sin(d) * L;
    return `<text x="${X(yy)}" y="${Y(zz) - 12}" text-anchor="middle" ${mono} font-size="15" font-weight="600" fill="var(--ink)">${fmtL(len)}</text>`;
  };
  s += legLabel(S.geo.a, -1) + legLabel(S.geo.b, 1);
  [[S.geo.tailA, -1], [S.geo.tailB, 1]].forEach(([tl, sg]) => {
    if (!(tl > 0)) return;
    const end = sg < 0 ? G.pts[0] : G.pts[G.pts.length - 1], prev = sg < 0 ? G.pts[1] : G.pts[G.pts.length - 2];
    const mx_ = X((end[1] + prev[1]) / 2), my = Y((end[2] + prev[2]) / 2);
    s += `<text x="${mx_ + sg * 8}" y="${my + 4}" text-anchor="${sg < 0 ? 'end' : 'start'}" ${mono} font-size="13" fill="var(--muted)">+${fmtL(tl)} wire</text>`;
  });
  s += `<text x="${W / 2}" y="20" text-anchor="middle" font-family="var(--body)" font-size="13" fill="var(--muted)">${fmtL(S.geo.a + S.geo.b + (S.geo.tailA || 0) + (S.geo.tailB || 0))} of ${whip ? 'whip and wire' : 'wire'} · ${S.mode === 'center' ? 'center-fed' : 'off-center-fed'}${S.geo.droop ? ` · inverted-V, legs ${S.geo.droop}° down` : ''} · drawn to scale</text>`;
  // height
  s += `<line x1="${fx - 16}" y1="${gy}" x2="${fx - 16}" y2="${fyy + 8}" stroke="var(--muted)" marker-start="url(#arr)" marker-end="url(#arr)"/>
    <text x="${fx - 22}" y="${(gy + fyy) / 2 + 4}" text-anchor="end" ${mono} font-size="14" font-weight="600" fill="var(--ink)">${fmtL(S.geo.ht)}</text>`;
  // feedline and shack
  const shW = 170, shX = W - 16 - shW, shY = gy - 62, fdy = gy - 22, lx = fx + 7;
  const path = `M${lx} ${fyy + 7} L${lx} ${fdy - 12} Q${lx} ${fdy} ${lx + 12} ${fdy} L${shX + 16} ${fdy}`;
  if (ladder) s += `<path d="${path}" fill="none" stroke="var(--ink)" stroke-width="8" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="var(--sky)" stroke-width="4.5" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="var(--ink)" stroke-width="4.5" stroke-dasharray="1.5 8" stroke-linejoin="round"/>`;
  else s += `<path d="${path}" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/>`;
  if (S.bloc === 'feed') s += `<rect x="${fx + 2}" y="${fyy + 9}" width="26" height="16" rx="3" fill="var(--accent)"/><text x="${fx + 15}" y="${fyy + 21}" text-anchor="middle" ${mono} font-size="10" font-weight="600" fill="var(--accent-ink)" style="stroke:none">${S.ratio}:1</text>`;
  s += `<text x="${lx + 10}" y="${Math.max(fyy + 40, fdy - 40)}" ${mono} font-size="14" font-weight="600" fill="var(--ink)">${fmtL(S.flen)}</text>
    <text x="${lx + 10}" y="${Math.max(fyy + 56, fdy - 24)}" font-family="var(--body)" font-size="12" fill="var(--muted)">${esc(S.line.name)}</text>`;
  s += `<path d="M${shX} ${gy} L${shX} ${shY} L${shX + shW / 2} ${shY - 26} L${shX + shW} ${shY} L${shX + shW} ${gy}" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round"/>`;
  const bx = shX + 16, tunX = shX + shW - 64;
  if (S.bloc === 'shack') s += `<rect x="${bx}" y="${fdy - 11}" width="32" height="22" rx="4" fill="var(--accent)"/><text x="${bx + 16}" y="${fdy + 4}" text-anchor="middle" ${mono} font-size="11" font-weight="600" fill="var(--accent-ink)" style="stroke:none">${S.ratio}:1</text>`;
  const cA = S.bloc === 'shack' ? bx + 32 : bx;
  s += `<path d="M${cA} ${fdy} C${cA + 22} ${fdy + 20}, ${tunX - 22} ${fdy + 20}, ${tunX} ${fdy}" fill="none" stroke="var(--ink)" stroke-width="3"/>`;
  s += `<rect x="${tunX}" y="${fdy - 14}" width="50" height="28" rx="4" fill="var(--ink)"/><text x="${tunX + 25}" y="${fdy + 4}" text-anchor="middle" font-family="var(--display)" font-size="12" font-weight="600" fill="var(--panel)" style="stroke:none">TUNER</text>`;
  s += `</svg>`;
  $('diagram').innerHTML = s;
}

// ================= Map =================
function setupCanvas(cv, h) {
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 600;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px';
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return [ctx, w, h];
}
const PADL = 66, PADR = 10, PADT = 26;
// Where the line length changes the antenna impedance, the lengths are solved in the background: first the ones the
// jumper helper needs, then the map's, coarse to fine. The map interpolates between them. The current length uses ZS.
let lenJob = 0;
function mapSamples() {
  const [a, b] = mapRange(), st = Math.max(1, Math.ceil((b - a) / 80)), xs = [];
  for (let L = a; L <= b + 1e-9; L += st) xs.push(L);
  if (xs[xs.length - 1] < b) xs.push(b);
  return xs;
}
function solvedLens(xs) {
  const base = lenBase(S.geo, S.ground, FEED, S.bands);
  const known = xs.filter(L => L !== S.flen && lenCache.has(base + '|' + L)).map(L => [L, lenCache.get(base + '|' + L)]);
  known.push([S.flen, ZS]); return known.sort((p, q) => p[0] - q[0]);
}
function startLenJob() {
  const job = lenJob, note = $('mapNote');
  if (!S.bands.length || !lengthMatters(S.geo, FEED)) { note.hidden = true; return; }
  const F = FEED, { geo, ground, bands } = S, base = lenBase(geo, ground, F, bands);
  const need = L => !lenCache.has(base + '|' + L), xs = mapSamples(), jump = jumperSamples();
  const jumpTodo = jump.filter(need);
  const mapTodo = [...xs.filter((_, k) => k % 4 === 0), ...xs.filter((_, k) => k % 4 === 2), ...xs.filter((_, k) => k % 2 === 1)].filter(L => need(L) && !jumpTodo.includes(L));
  let n = 0, last = performance.now(), jumpers = false;
  const total = jumpTodo.length + mapTodo.length;
  const tick = () => {
    if (job !== lenJob) return;
    const t0 = performance.now();
    while (n < total && performance.now() - t0 < 30 && (jumpers || n < jumpTodo.length)) {
      solveLen(base, geo, ground, F, bands, n < jumpTodo.length ? jumpTodo[n] : mapTodo[n - jumpTodo.length]); n++;
    }
    if (!jumpers) {
      if (n >= jumpTodo.length) { jumpers = true; renderJumpers(lenInterp(solvedLens(jump))); }
      else if ($('jumpWait')) $('jumpWait').textContent = `Solving the antenna at each line length… ${Math.round(n / jumpTodo.length * 100)}%`;
    }
    const done = n >= total;
    note.hidden = done; note.textContent = `Working out how the line's outside changes each length… ${Math.round(n / total * 100)}%`;
    if (done || performance.now() - last > 700) { last = performance.now(); renderMap(); }
    if (!done) setTimeout(tick, 0);
  };
  note.hidden = !total; note.textContent = "Working out how the line's outside changes each length…";
  setTimeout(tick, 30);
}
function mapRange() { const hi = Math.max(60, Math.ceil(S.flen * 1.8 / 10) * 10); return [3, hi]; }
function renderMap() {
  readColors();
  const [a, b] = mapRange(), step = Math.max(0.25, (b - a) / 400);
  const lens = []; for (let L = a; L <= b + 1e-9; L += step) lens.push(+L.toFixed(3));
  const zAt = lengthMatters(S.geo, FEED) ? lenInterp(solvedLens(mapSamples())) : i => ZS[i];
  const grid = S.bands.map((band, i) => lens.map(L => evalBand(band, zAt(i, L), S, L, S.ratio).worst));
  mapData = { lens, grid, a, b };
  const cv = $('map'), rows = S.bands.length + 1, rowH = 22, H = PADT + rows * rowH + 6 + 30;
  const [ctx, W] = setupCanvas(cv, H);
  const plotW = W - PADL - PADR, x = L => PADL + (L - a) / (b - a) * plotW, cw = plotW / lens.length + 0.6;
  ctx.font = `600 12px ${C.mono}`;
  const nB = S.bands.length, pB = S.bands.filter(x => x.prio).length;
  ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText('all', PADL - 8, PADT + rowH / 2);
  lens.forEach((L, j) => {
    let c = 0, pc = 0; grid.forEach((r, i) => { if (r[j] <= S.tmax) { c++; if (S.bands[i].prio) pc++; } });
    const hgt = nB ? (c / nB) * (rowH - 4) : 0;
    ctx.fillStyle = c === nB && nB ? C.accent : (pB && pc === pB ? C.ok : C.off);
    ctx.fillRect(x(L), PADT + rowH - 2 - hgt, cw, hgt);
  });
  S.bands.forEach((band, i) => {
    const y = PADT + (i + 1) * rowH + 6;
    ctx.fillStyle = band.prio ? C.ink : C.muted; ctx.fillText(band.n + 'm', PADL - 8, y + rowH / 2);
    if (band.prio) { ctx.save(); ctx.font = '12px system-ui, sans-serif'; ctx.fillText('★', PADL - 8 - ctx.measureText(band.n + 'm').width - 4, y + rowH / 2); ctx.restore(); }
    grid[i].forEach((w, j) => { ctx.fillStyle = statusColor(w, S.tmax); ctx.fillRect(x(lens[j]), y + 1, cw, rowH - 2); });
  });
  const da = toDisp(a), db = toDisp(b), sp = db - da, tick = [1, 2, 5, 10, 20, 25, 50, 100].find(t => sp / t <= 12) || 200;
  ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const yAx = PADT + rows * rowH + 12;
  for (let t = Math.ceil(da / tick) * tick; t <= db + 1e-9; t += tick) ctx.fillText(t, x(fromDisp(t)), yAx);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; if (W >= 560) ctx.fillText(`feedline length, ${UNIT} · ${S.ratio}:1 balun`, PADL, 16);
  if (S.flen >= a && S.flen <= b) {
    ctx.fillStyle = C.ink; ctx.fillRect(x(S.flen) - 1.5, PADT - 4, 3, rows * rowH + 10);
    ctx.textAlign = 'center'; ctx.fillText(fmtL(S.flen), Math.min(Math.max(x(S.flen), PADL + 40), W - 40), PADT - 8);
  }
  mapData.geom = { plotW, rowH };
}
function mapHit(ev) {
  if (!mapData) return null;
  const r = $('map').getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
  const { a, b, lens } = mapData, { plotW, rowH } = mapData.geom;
  if (px < PADL || px > PADL + plotW) return null;
  const L = a + (px - PADL) / plotW * (b - a), j = Math.min(lens.length - 1, Math.max(0, Math.round((L - a) / (b - a) * (lens.length - 1))));
  return { L: lens[j], j, row: Math.floor((py - PADT - 6) / rowH) - 1, px, py };
}
$('map').addEventListener('pointermove', ev => {
  const h = mapHit(ev), tip = $('tip');
  if (!h) { tip.hidden = true; return; }
  let txt = fmtL(h.L);
  if (h.row >= 0 && h.row < S.bands.length) txt += ` · ${S.bands[h.row].n} m · SWR ${fswr(mapData.grid[h.row][h.j])}`;
  else txt += ` · ${mapData.grid.filter(r => r[h.j] <= S.tmax).length}/${S.bands.length} bands`;
  tip.textContent = txt; tip.hidden = false;
  const W = $('mapbox').clientWidth; tip.style.left = Math.min(Math.max(h.px, 110), W - 110) + 'px'; tip.style.top = h.py + 'px';
});
$('map').addEventListener('pointerleave', () => $('tip').hidden = true);
$('map').addEventListener('click', ev => { const h = mapHit(ev); if (h) { setLen('flen', Math.round(h.L * 2) / 2); markCustom(); schedule(true); } });

// ================= SWR chart =================
const sweepF = []; for (let i = 0; i <= 150; i++) sweepF.push(1.8e6 * Math.pow(30 / 1.8, i / 150));
let sweepZ = null, sweepKey = '';
function startSweep() {
  const key = geoKey(S.geo, S.ground) + '|' + feedKey(FEED);
  if (key === sweepKey && sweepZ && sweepZ.every(Boolean)) { renderSWR(); return; }
  sweepKey = key; sweepZ = new Array(sweepF.length).fill(null);
  const job = ++sweepJob, g = S.geo, gr = S.ground; let i = 0;
  const step = () => {
    if (job !== sweepJob) return;
    const t0 = performance.now();
    while (i < sweepF.length && performance.now() - t0 < 30) { sweepZ[i] = antZ(sweepF[i], g, gr); i++; }
    renderSWR();
    if (i < sweepF.length) setTimeout(step, 0);
  };
  setTimeout(step, 0);
}
function renderSWR(skeleton) {
  const cv = $('swr'), H = 320, [ctx, W] = setupCanvas(cv, H);
  const pl = 46, pr = 12, pt = 10, pb = 30, pw = W - pl - pr, ph = H - pt - pb;
  const fx = f => pl + Math.log(f / 1.8e6) / Math.log(30 / 1.8) * pw, sy = s => pt + (1 - Math.log10(Math.min(Math.max(s, 1), 100)) / 2) * ph;
  ctx.font = `500 11px ${C.mono}`;
  BANDS.forEach(b => { ctx.fillStyle = S.bands.some(x => x.n === b.n) ? C['accent-soft'] : C.sunk; ctx.fillRect(fx(b.lo * 1e6) - 1, pt, Math.max(3, fx(b.hi * 1e6) - fx(b.lo * 1e6) + 2), ph); });
  ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  [1, 2, 3, 5, 10, 20, 50, 100].forEach(s => { const y = sy(s); ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(W - pr, y); ctx.stroke(); ctx.fillText(s + ':1', pl - 6, y); });
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  [2, 3.5, 5.3, 7, 10, 14, 18, 21, 24.9, 28].forEach(m => { if (W < 520 && [5.3, 24.9, 18].includes(m)) return; ctx.fillText(m, fx(m * 1e6), pt + ph + 8); });
  ctx.textAlign = 'right'; ctx.fillText('MHz', pl - 6, pt + ph + 8);
  ctx.strokeStyle = C.bad; ctx.setLineDash([2, 3]); const yl = sy(S.tmax); ctx.beginPath(); ctx.moveTo(pl, yl); ctx.lineTo(W - pr, yl); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = C.bad; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(`your tuner ${S.tmax}:1`, pl + 4, yl - 2);
  const legend = [];
  if (!skeleton && sweepZ) {
    const order = RATIOS.filter(r => r !== S.ratio).concat([S.ratio]);
    order.forEach(r => {
      const mine = r === S.ratio;
      ctx.strokeStyle = mine ? C.accent : C.off; ctx.lineWidth = mine ? 2.6 : 1.4; ctx.beginPath();
      let started = false;
      sweepZ.forEach((z, i) => { if (!z) return; const s = swrRef(chain(z, sweepF[i], S, S.flen, r).zt, 50); const X = fx(sweepF[i]), Y = sy(s); started ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); started = true; });
      ctx.stroke();
      legend.push(`<span><i style="background:${mine ? 'var(--accent)' : 'var(--off)'};height:3px;vertical-align:3px"></i>${r}:1${mine ? ' (yours)' : ''}</span>`);
    });
  }
  if (MEAS) {
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath(); let st = false;
    MEAS.f.forEach((f, i) => { if (f < 1.8e6 || f > 30e6) return; const X = fx(f), Y = sy(MEAS.swr[i]); st ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); st = true; });
    ctx.stroke(); ctx.setLineDash([]);
    legend.push(`<span><i style="background:var(--ink);height:3px;vertical-align:3px"></i>measured: ${esc(MEAS.name)}</span>`);
  }
  legend.push(`<span><i style="background:var(--bad);height:2px;vertical-align:3px"></i>your tuner's limit</span>`);
  $('swrLegend').innerHTML = legend.join('');
}

// ================= Radiation pattern =================
// Gain is referenced to the power going into the top of the feedline (antenna, ground loss, the line's outside and
// the choke included). "After line loss" also takes off the feedline and coax losses at the band centre.
let PAT_BAND = null; const patCache = new Map();
function gainDbi(sol, cur, Pin, th, ph, ground, f) {
  const E = farField(sol, cur, th, ph, ground, f), U = (E[0] ** 2 + E[1] ** 2 + E[2] ** 2 + E[3] ** 2) / (2 * ETA);
  return 10 * Math.log10(Math.max(4 * Math.PI * U / Pin, 1e-30));
}
function bandPattern(band) {
  const f = band.fc, key = f + '|' + geoKey(S.geo, S.ground) + '|' + feedKey(FEED);
  if (patCache.has(key)) return patCache.get(key);
  const { sys, sol } = solveSystem(f, S.geo, S.ground, FEED);
  const V = sys.split ? [[0.5, 0], [0.5, 0]] : [[1, 0]], cur = sol.solveCurrents(V);
  const Pin = 0.5 * V.reduce((a, v, i) => a + v[0] * cur.portI[i][0] + v[1] * cur.portI[i][1], 0);
  const gnd = S.ground, D = Math.PI / 180, free = gnd.type === 'free';
  const g = (el, az) => gainDbi(sol, cur, Pin, (90 - el) * D, az * D, gnd, f);
  // peak search: elevation 1..89 (or -89..89 in free space), azimuth every 5 degrees, then refine
  let best = { g: -999, el: 0, az: 0 };
  for (let el = free ? -88 : 2; el <= 88; el += 4) for (let az = 0; az < 360; az += 10) { const v = g(el, az); if (v > best.g) best = { g: v, el, az }; }
  for (let el = best.el - 4; el <= best.el + 4; el += 1) for (let az = best.az - 10; az <= best.az + 10; az += 2) { if (!free && el < 1) continue; const v = g(el, az); if (v > best.g) best = { g: v, el, az }; }
  const elev = az => { const a = []; for (let el = 0; el <= 180; el += 2) { const e = el <= 90 ? el : 180 - el, z = el <= 90 ? az : az + 180; a.push([el, free || e > 0 ? g(e, z) : -99]); } return a; };
  const azim = []; for (let az = 0; az <= 360; az += 4) azim.push([az, g(best.el, az)]);
  const low = Math.max(...[0, 90, 180, 270].map(az => g(10, az)));
  const r = { f, best, cutX: elev(0), cutY: elev(90), azim, low, cmShare: cmShare(sys, sol, cur) };
  patCache.set(key, r); if (patCache.size > 400) patCache.clear();
  return r;
}
// Rough share of the radiation coming from the feedline's outside: current-length moment of line wires vs all wires.
function cmShare(sys, sol, cur) {
  if (!sys.split) return 0;
  const { A, Ls } = sol.segs; let ant = 0, line = 0;
  // segments are created in wire order: the first three wires are the antenna
  let antLen = 0; sys.wires.slice(0, 3).forEach(w => { for (let i = 0; i + 1 < w.pts.length; i++) antLen += Math.hypot(...[0, 1, 2].map(j => w.pts[i + 1][j] - w.pts[i][j])); });
  let acc = 0;
  for (let s = 0; s < A.length; s++) {
    const [ar, ai, br, bi] = cur.Iseg[s], m = Ls[s] * (Math.hypot(ar, ai) + Math.hypot(br, bi)) / 2;
    if (acc < antLen - 1e-6) ant += m; else line += m;
    acc += Ls[s];
  }
  return line / (ant + line);
}
function polarSvg(series, opts) {
  // series: [{pts: [[angleDeg, dBi]], color, dash, w}], opts: {half, max, labels: [[angleDeg, text]], aria}
  const W = 320, H = opts.half ? 190 : 320, cx = W / 2, cy = opts.half ? 160 : 160, R = opts.half ? 134 : 124, span = 30;
  const rad = v => Math.max(0, (v - (opts.max - span)) / span) * R;
  const ang = a => opts.half ? Math.PI - a * Math.PI / 180 : (90 - a) * Math.PI / 180;
  const xy = (a, r) => [cx + r * Math.cos(ang(a)), cy - r * Math.sin(ang(a))];
  const txt = (x, y, t, anchor = 'middle') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-family="var(--mono)" font-size="10" fill="var(--muted)" style="paint-order:stroke;stroke:var(--panel);stroke-width:3px">${t}</text>`;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria)}" style="width:100%;max-width:340px;height:auto">`;
  [0, 10, 20, 30].forEach(d => { const r = rad(opts.max - d); s += opts.half ? `<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--line)"/>` : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--line)"/>`; });
  (opts.half ? [0, 30, 60, 90, 120, 150, 180] : [0, 45, 90, 135, 180, 225, 270, 315]).forEach(a => { const [x, y] = xy(a, R); s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line)"/>`; });
  (opts.labels || []).forEach(([a, t]) => {
    if (!opts.half && (a === 90 || a === 270)) { s += txt(cx + (a === 90 ? R - 3 : 3 - R), cy - 6, t, a === 90 ? 'end' : 'start'); return; }
    const [x, y] = xy(a, R + 8), anchor = Math.abs(x - cx) < 4 ? 'middle' : x > cx ? 'start' : 'end';
    s += txt(x, y + (opts.half && (a === 0 || a === 180) ? 14 : y < cy - 4 ? 0 : 10), t, anchor);
  });
  series.forEach(se => {
    const d = se.pts.map(([a, v], i) => { const [x, y] = xy(a, rad(v)); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
    s += `<path d="${d}${opts.half ? '' : 'Z'}" fill="none" stroke="${se.color}" stroke-width="${se.w || 2}" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''} stroke-linejoin="round"/>`;
  });
  // ring values along the lower right
  [0, 10, 20].forEach(d => { const r = rad(opts.max - d); const [x, y] = opts.half ? [cx + r, cy + 12] : xy(135, r); s += txt(x, y + (opts.half ? 0 : 10), d ? `−${d}` : `${opts.max.toFixed(0)} dBi`, opts.half ? 'middle' : 'start'); });
  return s + '</svg>';
}
function renderPattern() {
  const card = $('patCard'); if (!S.bands.length) { card.hidden = true; return; }
  card.hidden = false;
  if (!PAT_BAND || !S.bands.some(b => b.n === PAT_BAND)) PAT_BAND = (S.bands.find(b => b.prio) || S.bands[0]).n;
  $('patBands').innerHTML = S.bands.map(b => `<button type="button" data-pb="${b.n}" aria-pressed="${b.n === PAT_BAND}">${b.prio ? '★' : ''}${b.n} m</button>`).join('');
  $('patBands').querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => { PAT_BAND = btn.dataset.pb; renderPattern(); }));
  const i = S.bands.findIndex(b => b.n === PAT_BAND), band = S.bands[i], P = bandPattern(band), mx = Math.ceil(P.best.g);
  const c = chain(antZ(band.fc, S.geo, S.ground), band.fc, S, S.flen, S.ratio), feedLoss = c.loss;
  const elLabels = [[30, '30°'], [60, '60°'], [90, '90°'], [120, '60°'], [150, '30°']];
  $('patEl').innerHTML = polarSvg([{ pts: P.cutX, color: 'var(--accent)', w: 2.4 }, { pts: P.cutY, color: 'var(--copper)', dash: '5 4' }], { half: S.ground.type !== 'free', max: mx, labels: elLabels, aria: `Elevation pattern on ${band.n} m` });
  const azLabels = S.mode === 'ocf' ? [[0, 'broadside'], [90, 'long leg'], [270, 'short leg']] : [[0, 'broadside'], [90, 'wire end'], [270, 'wire end']];
  $('patAz').innerHTML = polarSvg([{ pts: P.azim, color: 'var(--accent)', w: 2.4 }], { half: false, max: mx, labels: azLabels, aria: `Azimuth pattern on ${band.n} m at ${P.best.el}° elevation` });
  $('patAzLbl').textContent = `Azimuth at ${P.best.el}° elevation, the peak`;
  $('patStats').innerHTML = [
    ['Peak gain', `${P.best.g.toFixed(1)} dBi at ${P.best.el}°`],
    ['At 10° elevation', `${P.low.toFixed(1)} dBi`],
    ['Line loss', fdb(feedLoss)],
    ['Peak, after line loss', `${(P.best.g - feedLoss).toFixed(1)} dBi`],
    ...(FEED.cm !== 'off' ? [['Current on the line', `${Math.round(P.cmShare * 100)}% of all`]] : []),
  ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  $('patNote').textContent = FEED.cm === 'off' ? 'The feedline is treated as perfectly balanced, so it adds nothing to the pattern. Turn on "Line’s outside" under Feed system to include its radiation.' : 'Includes radiation from the outside of the feedline and the coax, which fills in nulls and adds vertical polarization.';
  // all-band summary
  $('patTable').innerHTML = S.bands.map((b, j) => {
    const Q = bandPattern(b), cc = chain(antZ(b.fc, S.geo, S.ground), b.fc, S, S.flen, S.ratio), fl = cc.loss, ok = EV[S.ratio][j].worst <= S.tmax;
    return `<tr><td>${b.prio ? '★' : ''}${b.n} m</td><td>${Q.best.g.toFixed(1)}</td><td>${Q.best.el}°</td><td>${Q.low.toFixed(1)}</td><td>${fdb(fl)}</td><td>${ok ? (Q.best.g - fl).toFixed(1) : '<span class="hint">won’t tune</span>'}</td></tr>`;
  }).join('');
}

// ================= Measured sweep (.s1p / CSV) =================
let MEAS = null;
function parseSweep(text, name) {
  const lines = text.split(/\r?\n/);
  let mult = 1e9, fmt = 'MA', R0 = 50, isS1p = false;
  const f = [], swr = [];
  for (const raw of lines) {
    const ln = raw.trim();
    if (!ln || ln.startsWith('!')) continue;
    if (ln.startsWith('#')) {
      isS1p = true; const t = ln.toUpperCase().split(/\s+/);
      if (t.includes('HZ')) mult = 1; if (t.includes('KHZ')) mult = 1e3; if (t.includes('MHZ')) mult = 1e6; if (t.includes('GHZ')) mult = 1e9;
      if (t.includes('RI')) fmt = 'RI'; if (t.includes('DB')) fmt = 'DB'; if (t.includes('MA')) fmt = 'MA';
      const ri = t.indexOf('R'); if (ri >= 0 && +t[ri + 1]) R0 = +t[ri + 1];
      continue;
    }
    const v = ln.split(/[\s,;]+/).map(Number);
    if (v.some(x => !isFinite(x))) continue;
    if (isS1p && v.length >= 3) {
      let gr, gi;
      if (fmt === 'RI') { gr = v[1]; gi = v[2]; }
      else { const mag = fmt === 'DB' ? Math.pow(10, v[1] / 20) : v[1], ang = v[2] * Math.PI / 180; gr = mag * Math.cos(ang); gi = mag * Math.sin(ang); }
      const g = Math.min(Math.hypot(gr, gi), 0.999999);
      f.push(v[0] * mult); swr.push((1 + g) / (1 - g));
    } else if (!isS1p && v.length >= 2) {
      const fr = v[0] > 1e5 ? v[0] : v[0] * 1e6;   // Hz or MHz
      f.push(fr); swr.push(Math.max(1, v[1]));
    }
  }
  if (f.length < 3) throw new Error('No sweep points found');
  return { name, f, swr };
}
function measWorst(b) {
  let w = 0, n = 0;
  MEAS.f.forEach((f, i) => { if (f >= b.lo * 1e6 && f <= b.hi * 1e6) { w = Math.max(w, MEAS.swr[i]); n++; } });
  if (!n) { // nearest point to band centre if the sweep is coarse
    let bi = -1, bd = Infinity; MEAS.f.forEach((f, i) => { const d = Math.abs(f - b.fc); if (d < bd) { bd = d; bi = i; } });
    if (bi >= 0 && bd < 0.6e6) w = MEAS.swr[bi]; else return null;
  }
  return w;
}
$('s1p').addEventListener('change', ev => {
  const file = ev.target.files[0]; if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try { MEAS = parseSweep(String(rd.result), file.name); $('clearMeas').hidden = false; toast(`Loaded ${MEAS.f.length} points`); }
    catch (e) { toast('That file has no readable sweep. Use a .s1p from NanoVNA Saver or a CSV of MHz, SWR.', true); }
    try { localStorage.setItem(KEY + '.meas', JSON.stringify(MEAS)); } catch (e) { }
    renderBoard(); renderSWR();
    ev.target.value = '';
  };
  rd.readAsText(file);
});
$('clearMeas').addEventListener('click', () => { MEAS = null; $('clearMeas').hidden = true; try { localStorage.removeItem(KEY + '.meas'); } catch (e) { } renderBoard(); renderSWR(); });

// ================= Cut list, export & details =================
function cutItems() {
  const g = S.geo, items = [];
  if (S.mode === 'center') items.push(['Each leg', fmtL(g.a, 2), `${fmtL(g.a * 2, 2)} total${g.whip ? ' of whip' : ''}`]);
  else items.push(['Short leg', fmtL(g.a, 2), 'from the feed point'], ['Long leg', fmtL(g.b, 2), 'from the feed point']);
  const ang = a => a === 90 ? 'hanging down' : a === 45 ? 'sloped 45°' : 'straight out';
  if (g.tailA > 0) items.push([S.mode === 'center' ? 'Left end wire' : 'Short-side wire', fmtL(g.tailA, 2), ang(g.tailAngA)]);
  if (g.tailB > 0) items.push([S.mode === 'center' ? 'Right end wire' : 'Long-side wire', fmtL(g.tailB, 2), ang(g.tailAngB)]);
  items.push(['Feedline', fmtL(S.flen, 2), `${S.line.name}, VF ${S.vf.toFixed(2)}`]);
  items.push(['Balun', `${S.ratio}:1`, S.bloc === 'feed' ? 'at the feed point' : 'at the shack end']);
  if (S.coax) items.push(['Coax to tuner', fmtL(S.coax.len, 2), S.coax.line.name]);
  items.push([g.droop ? 'Apex height' : 'Height', fmtL(g.ht, 1), g.droop ? `legs ${g.droop}° down` : 'at the feed point']);
  return items;
}
function renderCut() { $('cutList').innerHTML = cutItems().map(([a, b, c]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b><em>${esc(c)}</em></div>`).join(''); }
function toast(m, bad) { const t = $('toast'); t.textContent = m; t.style.color = bad ? 'var(--bad)' : 'var(--ok)'; clearTimeout(toast.t); toast.t = setTimeout(() => t.textContent = '', 3000); }
function copyText(txt, okMsg) {
  const fb = () => { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(okMsg); } catch (e) { toast('Copy did not work here; select the text by hand', true); } ta.remove(); };
  try { navigator.clipboard.writeText(txt).then(() => toast(okMsg), fb); } catch (e) { fb(); }
}
$('copyCut').addEventListener('click', () => {
  const ev = EV[S.ratio], ok = S.bands.filter((b, i) => ev[i].worst <= S.tmax).map(b => b.n);
  copyText(['Antenna cut list', ...cutItems().map(([a, b, c]) => `${a}: ${b} (${c})`), `Tunes with a ${S.tmax}:1 tuner: ${ok.join(', ')} m`].join('\n'), 'Cut list copied');
});
function maaText() {
  const G = buildGeom(S.geo), pb = S.bands.find(b => b.prio) || S.bands[0] || BANDS[5];
  const L = ['Doublet Feedline Planner export', '*', (pb.fc / 1e6).toFixed(3), '***Wires***', String(G.pts.length - 1)];
  for (let i = 0; i + 1 < G.pts.length; i++) {
    const p = G.pts[i], q = G.pts[i + 1];
    L.push([p[0], p[1], p[2], q[0], q[1], q[2]].map(v => v.toFixed(4)).join(',\t') + ',\t' + G.radii[i].toExponential(3) + ',\t-1');
  }
  L.push('*** Source ***', '1,\t1', `w${G.feed}e,\t0.0,\t1.0`, '*** Load ***', '0,\t1', '*** Segmentation ***', '800,\t80,\t2.0,\t2',
    '*** G/H/M/R/AzEl/X ***', `${S.ground.type === 'free' ? 0 : 2},\t0.0,\t0,\t50.0,\t120,\t60,\t0.0`, '###Comment###',
    'Antenna along the Y axis; broadside along X. Z values are true heights above ground (height setting 0).',
    `Feed at the end of wire ${G.feed}. Element ${S.geo.whip ? 'tapered whip 10 mm to 3 mm diameter' : (S.geo.radius * 2000).toFixed(2) + ' mm wire'}.`,
    S.ground.type === 'free' ? 'Free space.' : `Set real ground in MMANA to dielectric ${S.ground.er}, conductivity ${S.ground.sigma * 1000} mS/m.`);
  return L.join('\r\n') + '\r\n';
}
$('copyMaa').addEventListener('click', () => copyText(maaText(), 'MMANA-GAL model copied. Paste it into a new .maa file.'));
let DL = null;
(async () => { try { DL = window.claude?.use ? await window.claude.use('downloads') : null; } catch (e) { DL = null; } $('saveMaa').hidden = !DL; })();
$('saveMaa').addEventListener('click', async () => {
  if (!DL) return;
  try { await DL.save({ filename: 'doublet-model.maa.txt', data: maaText() }); toast('Saved. Rename it to end in .maa'); }
  catch (e) {
    if (e && e.code === 'declined') return;
    if (e && (e.code === 'unavailable' || e.code === 'host_unavailable' || e.code === 'not_granted')) { $('saveMaa').hidden = true; toast('Saving is not available here. Use Copy instead.', true); }
    else if (e && e.code === 'rate_limited') toast('A save is already open. Try again in a moment.', true);
    else toast('Could not save the file. Use Copy instead.', true);
  }
});
function renderTable() {
  $('tbody').innerHTML = S.bands.map((b, i) => {
    const f = b.fc, za = antZ(f, S.geo, S.ground), c = chain(za, f, S, S.flen, S.ratio), e = EV[S.ratio][i];
    const z = S.bloc === 'feed' ? za : c.zBal, vpk = Math.sqrt(2 * S.pwr * (z[0] ** 2 + z[1] ** 2) / Math.max(z[0], 0.01));
    return `<tr><td>${b.prio ? '★' : ''}${b.n} m</td><td>${fz(za)}</td><td>${fz(c.zBal)}</td><td>${fz(c.zt)}</td><td>${fswr(c.swrLine)}</td><td>${fdb(c.lineDb + c.coaxDb)}</td><td>${Math.round(Math.min(vpk, 99999)).toLocaleString()} V</td></tr>`;
  }).join('');
}

// ================= Design finder =================
function niceStep(range, maxN, ftSteps) {
  const opts = UNIT === 'ft' ? ftSteps : ftSteps.map(v => ({ 0.5: 0.1, 1: 0.25, 2: 0.5, 5: 1, 10: 2 }[v] / FT));
  return opts.find(v => range / v <= maxN) || opts[opts.length - 1];
}
function buildCandidates(s) {
  const out = [];
  if (s.mode === 'center') {
    const lo = Math.max(6, getLen('sTmin') || 40), hi = Math.max(lo + 1, getLen('sTmax') || 135);
    const step = niceStep(hi - lo, 70, [1, 2, 5, 10]);
    const splits = $('tryOcf').checked ? [0.5, 0.42, 0.36, 0.33, 0.28, 0.22] : [0.5];
    for (let t = lo; t <= hi + 1e-9; t += step) splits.forEach(r => { const a = r === 0.5 ? t / 2 : Math.round(t * r * 2) / 2; out.push([+a.toFixed(3), +(t - a).toFixed(3)]); });
  } else {
    const aMax = Math.max(1, getLen('sAmax') || 17), bMax = Math.max(1, getLen('sBmax') || 17);
    const aLo = Math.max(1.5, aMax * 0.3), bLo = Math.max(1.5, bMax * 0.3);
    const st = niceStep(Math.max(aMax - aLo, bMax - bLo), 40, [0.5, 1, 2, 5]);
    for (let a = Math.round(aMax / st) * st; a >= aLo - 1e-9; a -= st) for (let b = Math.round(bMax / st) * st; b >= bLo - 1e-9; b -= st) if (a <= aMax + 1e-6 && b <= bMax + 1e-6) out.push([+a.toFixed(4), +b.toFixed(4)]);
  }
  return out;
}
$('fKeep').addEventListener('change', () => { $('fRangeFields').hidden = true; });
$('fRange').addEventListener('change', () => { $('fRangeFields').hidden = false; });
const FIND_VARY = 12, FIND_STEP = 4;   // element lengths tried, and feet between solved line lengths
$('find').addEventListener('click', () => {
  computeAll();
  if (!S.bands.length) return;
  const s = S, cands = buildCandidates(s), exact = isSimple(s.geo) && FEED.cm === 'off';
  let flens;
  if ($('fRange').checked) {
    const lo = Math.max(1, getLen('sFmin') || 20), hi = Math.max(lo + 1, getLen('sFmax') || 100), st = niceStep(hi - lo, 160, [0.5, 1, 2]);
    flens = []; for (let L = lo; L <= hi + 1e-9; L += st) flens.push(+L.toFixed(2));
  } else flens = [s.flen];
  const F = FEED, job = ++lenJob;   // the jumper and map work waits until the search is done
  const pool = [], label = $('find').textContent; let k = 0;
  $('find').disabled = true; $('prog').hidden = false;
  const progress = v => { $('prog').firstElementChild.style.width = v + '%'; $('find').textContent = `Searching… ${Math.round(v)}%`; };
  // zAt(i, L): impedances of band i with line length L
  const scoreLegs = (a, b, zAt, keep) => {
    const local = [];
    for (const r of RATIOS) for (const L of flens) {
      local.push({ a, b, flen: L, ratio: r, ...scoreOf(s.bands.map((band, i) => evalBand(band, zAt(i, L), s, L, r)), s.bands, s.tmax) });
    }
    return local.sort((p, q) => q.score - p.score).slice(0, keep);
  };
  const legs = (a, b) => ({ ...s.geo, a, b });
  // Same result, solved with exactly the lengths the fields will hold when it is loaded.
  const solve = r => {
    let a, b;
    if (Math.abs(r.a - r.b) < 0.01) a = b = asEntered(r.a + r.b) / 2; else { a = asEntered(r.a); b = asEntered(r.b); }
    const flen = asEntered(r.flen), zs = bandZ(legs(a, b), s.ground, { ...F, flen }, s.bands);
    const ev = s.bands.map((band, i) => evalBand(band, zs[i], s, flen, r.ratio));
    return { a, b, flen, ratio: r.ratio, ev, ...scoreOf(ev, s.bands, s.tmax) };
  };
  const good = list => {
    const top = list[0], g = top ? list.filter(r => r.pok === top.pok && r.ok >= top.ok - 1) : [];
    return g.length >= 3 ? g : list;
  };
  const finish = list => {
    list.sort((p, q) => q.score - p.score);
    pickSolved(good(list), {
      solve, max: 8, apart: (o, r) => Math.abs(o.a - r.a) + Math.abs(o.b - r.b) > 2.5 || Math.abs(o.flen - r.flen) > 6 || o.ratio !== r.ratio,
    }, picked => {
      $('find').disabled = false; $('find').textContent = label; $('prog').hidden = true;
      showResults(good(picked), s);
      if (job === lenJob) startLenJob();
    });
  };
  const tick = () => {
    const t0 = performance.now();
    while (k < cands.length && performance.now() - t0 < 45) {
      const [a, b] = cands[k++], zs = s.bands.map(band => band.freqs.map(f => (exact ? antZ : antZfast)(f, legs(a, b), s.ground)));
      pool.push(...scoreLegs(a, b, i => zs[i], 3));
    }
    progress(k / cands.length * (exact ? 100 : 20));
    if (k < cands.length) { setTimeout(tick, 0); return; }
    if (exact) { finish(pool); return; }
    // Re-score the best element lengths with the full model. Where the line length changes the antenna impedance,
    // that takes a solve every FIND_STEP feet of line for each of them.
    pool.sort((p, q) => q.score - p.score);
    const seen = new Set(), tasks = []; let nVary = 0;
    for (const r of pool) {
      const key = r.a + '|' + r.b; if (seen.has(key)) continue;
      const g = legs(r.a, r.b), vary = flens.length > 1 && lengthMatters(g, F);
      if (vary && ++nVary > FIND_VARY) continue;
      seen.add(key);
      const lo = flens[0], span = flens[flens.length - 1] - lo, n = vary ? Math.max(1, Math.ceil(span / FIND_STEP)) : 0;
      const known = [], base = lenBase(g, s.ground, F, s.bands);
      for (let m = 0; m <= n; m++) tasks.push({ g, base, known, L: vary ? +(lo + span * m / n).toFixed(2) : flens[0], last: m === n });
      if (seen.size >= 24) break;
    }
    const refined = []; let j = 0;
    const refine = () => {
      const t1 = performance.now();
      while (j < tasks.length && performance.now() - t1 < 45) {
        const t = tasks[j++]; t.known.push([t.L, solveLen(t.base, t.g, s.ground, F, s.bands, t.L)]);
        if (t.last) refined.push(...scoreLegs(t.g.a, t.g.b, lenInterp(t.known, true), 40));
      }
      progress(20 + 75 * j / tasks.length);
      if (j < tasks.length) setTimeout(refine, 0); else finish(refined);
    };
    setTimeout(refine, 0);
  };
  setTimeout(tick, 0);
});
function showResults(list, s) {
  const box = $('results'); box.innerHTML = '';
  const pn = s.bands.filter(b => b.prio).length;
  list.forEach((r, i) => {
    const center = Math.abs(r.a - r.b) < 0.01;
    const spec = center ? `${fmtL(r.a + r.b)} center-fed` : `${fmtL(r.a)} + ${fmtL(r.b)} off-center`;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'res';
    btn.innerHTML = `<span class="rk">${i + 1}</span>
      <span class="spec">${spec}<small>${fmtL(r.flen)} ${esc(s.line.name)} · ${r.ratio}:1 balun</small></span>
      <span class="meta">${pn ? `★ ${r.pok}/${pn} priority · ` : ''}${r.ok}/${s.bands.length} bands · worst ${pn ? '★ ' : ''}SWR ${fswr(pn ? r.pworst : r.worst)} · avg line loss ${r.avgLoss == null ? '–' : fdb(r.avgLoss)}</span>
      <span class="bands">${chipsHtml(r.ev, s)}</span>`;
    btn.addEventListener('click', () => {
      if (center) { setMode('center'); setLen('tlen', r.a + r.b); }
      else { setMode('ocf'); setLen('legA', r.a); setLen('legB', r.b); }
      setLen('flen', r.flen); setRatio(r.ratio);
      markCustom(); schedule(true); window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    box.appendChild(btn);
  });
  if (!list.length) box.innerHTML = '<p class="sub" style="margin:0">No designs found. Widen the limits and try again.</p>';
}

// ================= Presets & persistence =================
function applyPreset(id) {
  const p = PRESET_BY_ID[id]; if (!p) return;
  if (p.t) { setMode('center'); setLen('tlen', p.t); } else { setMode('ocf'); setLen('legA', p.a); setLen('legB', p.b); }
  if (p.aMax) { setLen('sAmax', p.aMax); setLen('sBmax', p.bMax); }
  setLen('ht', p.ht); $('droop').value = String(p.droop || 0);
  $('wire').value = p.whip ? 'whip' : '1.628';
  if (p.ground) $('ground').value = p.ground;
  setLen('tailA', p.tailA || 0); setLen('tailB', p.tailB || 0);
  $('tailAngA').value = String(p.tailAngA || 0); $('tailAngB').value = String(p.tailAngB || 0);
  $('tailBox').open = !!(p.tailA || p.tailB);
  const ft = p.ftype || 'win450'; $('ftype').value = ft; $('fvf').value = lineById(ft).vf;
  setLen('flen', p.flen); setRatio(p.ratio);
  $('cm').value = p.cm || 'choke'; setLen('fdrop', p.fdrop ?? Math.max(0, p.ht - 1)); $('bloc').value = p.bloc || 'shack';
  setLen('clen', p.clen || 0); if (p.clen) $('ctype').value = 'rg213';
  BANDS.forEach(b => { $('on' + b.n).checked = p.bands.includes(b.n); $('pr' + b.n).checked = p.prio.includes(b.n); });
  $('presetNote').textContent = p.note || '';
  $('results').innerHTML = '<p class="sub" style="margin:0">Set your limits and press Find. Tap a result to load it.</p>';
  schedule(true);
}
function markCustom() { $('preset').value = 'custom'; $('presetNote').textContent = ''; }
const FIELDS = ['cm', 'fdrop', 'tlen', 'legA', 'legB', 'ht', 'droop', 'wire', 'ground', 'tailA', 'tailAngA', 'tailB', 'tailAngB', 'ftype', 'cz0', 'closs', 'flen', 'fvf', 'bloc', 'ctype', 'clen', 'tuner', 'pwr', 'sTmin', 'sTmax', 'sAmax', 'sBmax', 'sFmin', 'sFmax', 'preset'];
const KEY = 'doubletPlanner.v7';
function save() {
  try {
    const o = { unit: UNIT, mode: MODE, ratio: RATIO, f: {}, on: BANDS.filter(b => $('on' + b.n).checked).map(b => b.n), pr: BANDS.filter(b => $('pr' + b.n).checked).map(b => b.n) };
    FIELDS.forEach(id => o.f[id] = $(id).value);
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch (e) { }
}
function restore() {
  try {
    const m = JSON.parse(localStorage.getItem(KEY + '.meas') || 'null'); if (m && m.f) { MEAS = m; $('clearMeas').hidden = false; }
  } catch (e) { }
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!o) return false;
    if (o.unit === 'm') { UNIT = 'm'; document.querySelectorAll('.u').forEach(s => s.textContent = 'm'); $('uft').setAttribute('aria-pressed', 'false'); $('um').setAttribute('aria-pressed', 'true'); }
    FIELDS.forEach(id => { if (o.f[id] != null && o.f[id] !== '') $(id).value = o.f[id]; });
    BANDS.forEach(b => { $('on' + b.n).checked = o.on.includes(b.n); $('pr' + b.n).checked = o.pr.includes(b.n); });
    setMode(o.mode || 'center'); setRatio(o.ratio || 4);
    const p = PRESET_BY_ID[$('preset').value]; $('presetNote').textContent = p ? p.note : '';
    if ((+$('tailA').value || 0) > 0 || (+$('tailB').value || 0) > 0) $('tailBox').open = true;
    return true;
  } catch (e) { return false; }
}

// ================= Wiring =================
document.querySelectorAll('.rack input, .rack select').forEach(el => {
  if (el.id === 'preset' || el.closest('.chips')) return;
  el.addEventListener('input', () => { if (!['tuner', 'pwr'].includes(el.id)) markCustom(); schedule(); });
});
$('preset').addEventListener('change', () => applyPreset($('preset').value));
$('ftype').addEventListener('change', () => { const L = lineById($('ftype').value); $('fvf').value = L.vf; if (L.z0 === 50 && $('bloc').value === 'shack') $('bloc').value = 'feed'; schedule(true); });
$('mCenter').addEventListener('click', () => { if (MODE === 'center') return; const t = getLen('legA') + getLen('legB'); setMode('center'); setLen('tlen', t); markCustom(); schedule(true); });
$('mOcf').addEventListener('click', () => { if (MODE === 'ocf') return; const t = getLen('tlen'); setMode('ocf'); setLen('legA', t * 0.36); setLen('legB', t * 0.64); markCustom(); schedule(true); });
document.querySelectorAll('[data-ratio]').forEach(b => b.addEventListener('click', () => { setRatio(+b.dataset.ratio); markCustom(); schedule(true); }));
$('uft').addEventListener('click', () => setUnit('ft'));
$('um').addEventListener('click', () => setUnit('m'));
let lastW = 0;
window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) < 2) return; lastW = window.innerWidth; clearTimeout(window.__rt); window.__rt = setTimeout(() => { if (S) { renderMap(); renderSWR(); } }, 120); });
const redraw = () => { if (!S) return; readColors(); renderMap(); renderSWR(); };
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
readColors();
if (restore()) schedule(true); else { $('preset').value = DEFAULT_PRESET; applyPreset(DEFAULT_PRESET); }
// Some viewers (file previews, private windows) throw away saved settings on every open. Say so, so a reset is not a surprise.
try { const t = KEY + '.probe'; localStorage.setItem(t, '1'); localStorage.removeItem(t); }
catch (e) { $('presetNote').textContent = 'This viewer does not keep settings, so the planner starts from this preset each time it opens. Open the file in a normal browser tab to keep your changes. ' + $('presetNote').textContent; }
if (document.fonts) document.fonts.ready.then(redraw);
