// Pass/fail checks for the solvers. Run: node tests/run.js
require('./env.js');
const V = __dirname + '/../validation/';
let fails = 0, n = 0;
const fmt = z => `${z[0].toFixed(1)}${z[1] >= 0 ? '+' : '−'}j${Math.abs(z[1]).toFixed(1)}`;
const relErr = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.hypot(b[0], b[1]);
function check(name, ok, detail) { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); }
const inv = y => { const d = y[0] * y[0] + y[1] * y[1]; return [y[0] / d, -y[1] / d]; };

// 1. wireZ against the independent exact-kernel reference (tapered and stepped radius)
{
  const ref = require(V + 'exact_ref.json'), h = ref.half_length_m;
  const radius = {
    'uniform5mm': () => 0.005, 'uniform1.85mm': () => 0.00185,
    'taper5to1.85mm': i => 0.005 + (0.00185 - 0.005) * (i + 0.5) / 5,
    'step4to0.5mm': null,
  };
  for (const [name, c] of Object.entries(ref.cases)) {
    let pts, radii, feed;
    if (name === 'step4to0.5mm') { pts = [[0, -h, 10], [0, -2.6, 10], [0, 0, 10], [0, 2.6, 10], [0, h, 10]]; radii = [0.0005, 0.004, 0.004, 0.0005]; feed = 2; }
    else {
      const leg = [1, 2, 3, 4, 5].map(i => h * i / 5), rl = [0, 1, 2, 3, 4].map(radius[name]);
      pts = [...leg.slice().reverse().map(y => [0, -y, 10]), [0, 0, 10], ...leg.map(y => [0, y, 10])];
      radii = [...rl.slice().reverse(), ...rl]; feed = 5;
    }
    c.freqs.forEach((f, i) => {
      const z = wireZ(f * 1e6, pts, radii, feed, { type: 'free' }), e = relErr(z, c.z[i]);
      check(`wireZ vs exact kernel, ${name} ${f} MHz`, e < 0.02, `${fmt(z)} vs ${fmt(c.z[i])} (${(e * 100).toFixed(1)} %)`);
    });
  }
}
// 2. the multi-wire solver reproduces wireZ on a single wire
{
  const pts = [[0, -3.66, 8.5], [0, -1.8, 8.5], [0, 0, 8.5], [0, 2.6, 8.5], [0, 5.18, 8.5], [0, 5.18, 7.6]], radii = [0.0019, 0.0045, 0.0045, 0.0019, 0.0005];
  const g = { type: 'real', er: 13, sigma: 0.002 };
  for (const f of [7.15e6, 14.175e6, 28.5e6]) {
    let tot = 0; for (let i = 0; i + 1 < pts.length; i++) tot += Math.hypot(...[0, 1, 2].map(j => pts[i + 1][j] - pts[i][j]));
    const a = wireZ(f, pts, radii, 2, g), s = wiresSolve(f, [{ pts, radii }], g, { dmax: Math.min(C0 / f / 22, tot / 26), ports: [{ at: pts[2], dir: [0, 1, 0] }] });
    const b = inv(s.Y[0][0]), e = relErr(b, a);
    check(`wiresSolve = wireZ, ${f / 1e6} MHz`, e < 1e-9, `${fmt(b)} vs ${fmt(a)}`);
  }
}
// 3. far field: radiated power equals input power in free space, and gain matches NEC-2 (uniform wire)
{
  const FT_ = 0.3048, H = 28 * FT_, r = 0.0032, A = 12 * FT_, B = 17 * FT_, hang = 3 * FT_;
  const wire = { pts: [[0, -A, H], [0, 0, H], [0, B, H], [0, B, H - hang]], radii: [r, r, r] };
  const nec = require(V + 'rp_nec.json');
  for (const [key, v] of Object.entries(nec)) {
    const [fs, gt] = key.split('|'), f = +fs * 1e6, ground = gt === 'free' ? { type: 'free' } : { type: 'real', er: 13, sigma: 0.002 };
    const s = wiresSolve(f, [wire], ground, { dmax: 0.1, ports: [{ at: [0, 0, H], dir: [0, 1, 0] }] });
    const cur = s.solveCurrents([[1, 0]]), Pin = 0.5 * cur.portI[0][0];
    const G = (th, ph) => { const E = farField(s, cur, th, ph, ground, f); return 10 * Math.log10(4 * Math.PI * (E[0] ** 2 + E[1] ** 2 + E[2] ** 2 + E[3] ** 2) / (2 * 376.730313) / Pin); };
    if (gt === 'free') {
      let P = 0; const m = 36, k = 72;
      for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { const th = (i + 0.5) * Math.PI / m, ph = (j + 0.5) * 2 * Math.PI / k; P += Math.pow(10, G(th, ph) / 10) * Math.sin(th) * (Math.PI / m) * (2 * Math.PI / k); }
      check(`power balance, free space ${fs} MHz`, Math.abs(P / (4 * Math.PI) - 1) < 0.01, `radiated/input ${(P / (4 * Math.PI)).toFixed(4)}`);
    }
    let worst = 0;
    v.g.forEach((row, i) => row.forEach((gn, j) => { if (gn > -20) worst = Math.max(worst, Math.abs(G(i * 10 * Math.PI / 180, j * 45 * Math.PI / 180) - gn)); }));
    check(`gain vs NEC-2, ${gt} ${fs} MHz`, worst < 0.5, `worst ${worst.toFixed(2)} dB`);
  }
}
// 4. feedline outside: the wire-plus-line model against NEC-2 with the ladder line as two real wires.
// NEC itself moves by 10-20 % between segment sizes here, so this is a sanity bound, not a tight match.
{
  const FT_ = 0.3048, H = 28 * FT_, r = 0.0032, A = 12 * FT_, B = 17 * FT_, hang = 3 * FT_, zb = 1.0, xr = 10 - (H - zb), d = 0.0125;
  const nec = require(V + 'feedline_nec.json'), g = { type: 'real', er: 13, sigma: 0.002 };
  for (const [fs, [, zf]] of Object.entries(nec)) {
    const f = +fs * 1e6;
    const s = wiresSolve(f, [
      { pts: [[0, -A, H], [0, -d, H]], radii: [r] }, { pts: [[0, -d, H], [0, 0, H], [0, d, H]], radii: [r, r] },
      { pts: [[0, d, H], [0, B, H], [0, B, H - hang]], radii: [r, r] }, { pts: [[0, 0, H], [0, 0, zb], [xr, 0, zb]], radii: [0.004, 0.004] },
    ], g, { ports: [{ at: [0, -d, H], dir: [0, 1, 0] }, { at: [0, d, H], dir: [0, 1, 0] }] });
    const Y = s.Y, sy = [0, 1].map(c => Y[0][0][c] + Y[0][1][c] + Y[1][0][c] + Y[1][1][c]), zt = inv(sy).map(x => x * 4);
    const z = lineXform(zt, 447, 10, 1.0, 0, f).Z, s1 = swrRef([z[0] / 4, z[1] / 4], 50), s2 = swrRef([zf[0] / 4, zf[1] / 4], 50);
    const ratio = Math.max(s1, s2) / Math.min(s1, s2);
    check(`feedline model vs NEC two-wire line, ${fs} MHz`, ratio < 1.6, `SWR after 4:1 ${s1.toFixed(1)} vs NEC ${s2.toFixed(1)}`);
  }
}
// line loss against power bookkeeping from the voltage and current along the line (ABCD form)
for (const [R, X] of [[27.3, -587], [81, -10]]) {
  const f = 7.15e6, Z0 = 390, ft = 52, dB100 = 0.045 * Math.sqrt(7.15) + 0.0012 * 7.15, vf = 0.91;
  const a = dB100 / 8.685889638 * ft / 100, b = 2 * Math.PI * f / (C0 * vf) * ft * 0.3048;
  const ch = [Math.cosh(a) * Math.cos(b), Math.sinh(a) * Math.sin(b)], sh = [Math.sinh(a) * Math.cos(b), Math.cosh(a) * Math.sin(b)];
  const mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  const zc = mul([R, X], ch), zs = mul([R, X], sh), V = [zc[0] + Z0 * sh[0], zc[1] + Z0 * sh[1]], I = [zs[0] / Z0 + ch[0], zs[1] / Z0 + ch[1]];
  const want = 10 * Math.log10((V[0] * I[0] + V[1] * I[1]) / R), got = lineXform([R, X], Z0, ft * 0.3048, vf, dB100, f).lossDb;
  check(`line loss vs V·I power, ${R}${X < 0 ? '−' : '+'}j${Math.abs(X)} Ω`, Math.abs(got - want) < 0.005, `${got.toFixed(3)} vs ${want.toFixed(3)} dB`);
}
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
