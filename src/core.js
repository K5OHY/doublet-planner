
// ---------- Doublet solver core ----------
// Hallen integral equation, pulse basis, point matching, delta-gap feed at center.
// Ground modelled with an image wire weighted by the vertical-incidence Fresnel coefficient.
const C0 = 299792458, ETA = 376.730313, EPS0 = 8.8541878128e-12;
const FT = 0.3048;

// Gauss-Legendre 8 point
const GX = [-0.9602898564975363,-0.7966664774136267,-0.5255324099163290,-0.1834346424956498,0.1834346424956498,0.5255324099163290,0.7966664774136267,0.9602898564975363];
const GW = [0.1012285362903763,0.2223810344533745,0.3137066458778873,0.3626837833783620,0.3626837833783620,0.3137066458778873,0.2223810344533745,0.1012285362903763];

function groundGamma(f, ground) {
  if (ground.type === 'free') return [0, 0];
  if (ground.type === 'perfect') return [-1, 0];
  // eps_c = er - j*sigma/(w eps0); n = sqrt(eps_c); Gamma = (1-n)/(1+n)
  const er = ground.er, im = -ground.sigma / (2 * Math.PI * f * EPS0);
  const mag = Math.hypot(er, im), ang = Math.atan2(im, er);
  const nr = Math.sqrt(mag) * Math.cos(ang / 2), ni = Math.sqrt(mag) * Math.sin(ang / 2);
  // (1-n)/(1+n)
  const ar = 1 - nr, ai = -ni, br = 1 + nr, bi = ni;
  const d = br * br + bi * bi;
  return [(ar * br + ai * bi) / d, (ai * br - ar * bi) / d];
}

// Feedpoint impedance of a straight horizontal center-fed wire.
// totalLen m, radius m, height m, f Hz
function dipoleZ(f, totalLen, radius, height, ground, Nforce) {
  // Triangle (piecewise-linear) basis on interior nodes, current forced to zero at wire ends.
  const k = 2 * Math.PI * f / C0;
  const lam = C0 / f;
  let N = Math.ceil(totalLen / lam * 20);
  N = Math.max(20, Math.min(90, N));
  if (Nforce) N = Nforce;
  if (N % 2) N++;            // even segment count -> node at the center (feed)
  const L = totalLen / 2, D = totalLen / N, a = radius;
  const [gr, gi] = groundGamma(f, ground);
  const h2 = 2 * height, hasImg = gr !== 0 || gi !== 0;
  const inv4pi = 1 / (4 * Math.PI);
  const Kr = new Float64Array(N + 1), Ki = new Float64Array(N + 1);
  for (let j = 0; j <= N; j++) {
    const d = j * D;
    // static part, analytic
    const S = (u0, u1) => [Math.asinh(u1 / a) - Math.asinh(u0 / a), Math.hypot(u1, a) - Math.hypot(u0, a)];
    const [A1, B1] = S(d - D, d), [A2, B2] = S(d, d + D);
    let sr = ((D - d) / D) * A1 + B1 / D + ((D + d) / D) * A2 - B2 / D, si = 0, ir = 0, ii = 0;
    for (const side of [-1, 1]) {
      for (let g = 0; g < 8; g++) {
        const v = side * (D / 2) * (1 + GX[g]);           // v in [0,D] or [-D,0]
        const w = GW[g] * (D / 2) * (1 - Math.abs(v) / D);
        const u = d - v, R = Math.sqrt(u * u + a * a);
        sr += w * (Math.cos(k * R) - 1) / R; si -= w * Math.sin(k * R) / R;
        if (hasImg) { const R2 = Math.sqrt(u * u + h2 * h2); ir += w * Math.cos(k * R2) / R2; ii -= w * Math.sin(k * R2) / R2; }
      }
    }
    Kr[j] = inv4pi * (sr + gr * ir - gi * ii);
    Ki[j] = inv4pi * (si + gr * ii + gi * ir);
  }
  const nb = N - 1, n1 = nb + 1;  // unknowns: nb node currents + C
  const Ar = new Float64Array(n1 * n1), Ai = new Float64Array(n1 * n1);
  const br = new Float64Array(n1), bi = new Float64Array(n1);
  for (let m = 0; m < n1; m++) {
    const im = m < nb ? m + 1 : N;   // match at interior nodes, then at the wire end
    const zm = -L + im * D;
    for (let n = 0; n < nb; n++) {
      const j = Math.abs(im - (n + 1));
      Ar[m * n1 + n] = Kr[j]; Ai[m * n1 + n] = Ki[j];
    }
    Ar[m * n1 + nb] = 0; Ai[m * n1 + nb] = Math.cos(k * zm) / ETA;
    br[m] = 0; bi[m] = -0.5 * Math.sin(k * Math.abs(zm)) / ETA;
  }
  const x = csolve(Ar, Ai, br, bi, n1);
  const c = N / 2 - 1;
  const Ir = x[0][c], Ii = x[1][c], den = Ir * Ir + Ii * Ii;
  return [Ir / den, -Ii / den];
}

function csolve(Ar, Ai, br, bi, n) {
  for (let col = 0; col < n; col++) {
    let p = col, best = -1;
    for (let r = col; r < n; r++) {
      const v = Ar[r * n + col] ** 2 + Ai[r * n + col] ** 2;
      if (v > best) { best = v; p = r; }
    }
    if (p !== col) {
      for (let cc = 0; cc < n; cc++) {
        let t = Ar[p * n + cc]; Ar[p * n + cc] = Ar[col * n + cc]; Ar[col * n + cc] = t;
        t = Ai[p * n + cc]; Ai[p * n + cc] = Ai[col * n + cc]; Ai[col * n + cc] = t;
      }
      let t = br[p]; br[p] = br[col]; br[col] = t; t = bi[p]; bi[p] = bi[col]; bi[col] = t;
    }
    const pr = Ar[col * n + col], pi = Ai[col * n + col], pd = pr * pr + pi * pi;
    for (let r = col + 1; r < n; r++) {
      const er = Ar[r * n + col], ei = Ai[r * n + col];
      if (er === 0 && ei === 0) continue;
      const fr = (er * pr + ei * pi) / pd, fi = (ei * pr - er * pi) / pd;
      for (let cc = col; cc < n; cc++) {
        const ar = Ar[col * n + cc], ai = Ai[col * n + cc];
        Ar[r * n + cc] -= fr * ar - fi * ai; Ai[r * n + cc] -= fr * ai + fi * ar;
      }
      br[r] -= fr * br[col] - fi * bi[col]; bi[r] -= fr * bi[col] + fi * br[col];
    }
  }
  const xr = new Float64Array(n), xi = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let sr = br[r], si = bi[r];
    for (let cc = r + 1; cc < n; cc++) {
      const ar = Ar[r * n + cc], ai = Ai[r * n + cc];
      sr -= ar * xr[cc] - ai * xi[cc]; si -= ar * xi[cc] + ai * xr[cc];
    }
    const pr = Ar[r * n + r], pi = Ai[r * n + r], pd = pr * pr + pi * pi;
    xr[r] = (sr * pr + si * pi) / pd; xi[r] = (si * pr - sr * pi) / pd;
  }
  return [xr, xi];
}

// Off-center-fed straight horizontal wire: legs a (m) and b (m), feed at the junction.
function ocfZ(f, legA, legB, radius, height, ground) {
  const k = 2 * Math.PI * f / C0, lam = C0 / f, total = legA + legB;
  const D0 = Math.min(lam / 20, total / 24);
  // Pick a segment count that puts the feed point as close as possible to the real split.
  const Nmin = Math.max(8, Math.ceil(total / D0)), frac = legA / total;
  let N = Nmin, nA = Math.max(1, Math.round(frac * Nmin)), err = Math.abs(nA / Nmin - frac);
  for (let n = Nmin + 1; n <= Math.min(Math.round(Nmin * 1.6), 160) && err * total > 0.01 * total / Nmin; n++) {
    const k = Math.max(1, Math.round(frac * n)), e = Math.abs(k / n - frac);
    if (e < err - 1e-12) { N = n; nA = k; err = e; }
  }
  const D = total / N, L = total / 2, a = radius;
  const zf = -L + nA * D;
  const [gr, gi] = groundGamma(f, ground);
  const h2 = 2 * height, hasImg = gr !== 0 || gi !== 0, inv4pi = 1 / (4 * Math.PI);
  const Kr = new Float64Array(N + 1), Ki = new Float64Array(N + 1);
  for (let j = 0; j <= N; j++) {
    const d = j * D;
    const S = (u0, u1) => [Math.asinh(u1 / a) - Math.asinh(u0 / a), Math.hypot(u1, a) - Math.hypot(u0, a)];
    const [A1, B1] = S(d - D, d), [A2, B2] = S(d, d + D);
    let sr = ((D - d) / D) * A1 + B1 / D + ((D + d) / D) * A2 - B2 / D, si = 0, ir = 0, ii = 0;
    for (const side of [-1, 1]) for (let g = 0; g < 8; g++) {
      const v = side * (D / 2) * (1 + GX[g]), w = GW[g] * (D / 2) * (1 - Math.abs(v) / D);
      const u = d - v, R = Math.sqrt(u * u + a * a);
      sr += w * (Math.cos(k * R) - 1) / R; si -= w * Math.sin(k * R) / R;
      if (hasImg) { const R2 = Math.sqrt(u * u + h2 * h2); ir += w * Math.cos(k * R2) / R2; ii -= w * Math.sin(k * R2) / R2; }
    }
    Kr[j] = inv4pi * (sr + gr * ir - gi * ii); Ki[j] = inv4pi * (si + gr * ii + gi * ir);
  }
  const nb = N - 1, n1 = nb + 2;
  const Ar = new Float64Array(n1 * n1), Ai = new Float64Array(n1 * n1), br = new Float64Array(n1), bi = new Float64Array(n1);
  for (let m = 0; m < n1; m++) {
    const im = m < nb ? m + 1 : (m === nb ? 0 : N);
    const zm = -L + im * D;
    for (let n = 0; n < nb; n++) { const j = Math.abs(im - (n + 1)); Ar[m * n1 + n] = Kr[j]; Ai[m * n1 + n] = Ki[j]; }
    Ai[m * n1 + nb] = Math.cos(k * zm) / ETA; Ai[m * n1 + nb + 1] = Math.sin(k * zm) / ETA;
    bi[m] = -0.5 * Math.sin(k * Math.abs(zm - zf)) / ETA;
  }
  const x = csolve(Ar, Ai, br, bi, n1);
  const c = nA - 1, Ir = x[0][c], Ii = x[1][c], den = Ir * Ir + Ii * Ii;
  return [Ir / den, -Ii / den];
}

// Lossy line: Zin given load Z, Z0 real, length m, VF, loss dB/100ft matched at f
function lineXform(ZL, Z0, lenM, vf, lossDb100, f) {
  const alpha = lossDb100 / 8.685889638 / (100 * FT); // Np/m
  const beta = 2 * Math.PI * f / (C0 * vf);
  // Gamma_L
  const [zr, zi] = ZL;
  const nr = zr - Z0, ni = zi, dr = zr + Z0, di = zi, dd = dr * dr + di * di;
  const gr = (nr * dr + ni * di) / dd, gi = (ni * dr - nr * di) / dd;
  const g2 = gr * gr + gi * gi;
  // Gamma_in = Gamma_L * exp(-2 gamma l)
  const e = Math.exp(-2 * alpha * lenM), ph = -2 * beta * lenM;
  const c = Math.cos(ph), s = Math.sin(ph);
  const Gr = e * (gr * c - gi * s), Gi = e * (gr * s + gi * c);
  // Zin = Z0 (1+G)/(1-G)
  const ar = 1 + Gr, ai = Gi, br = 1 - Gr, bi = -Gi, bd = br * br + bi * bi;
  const Zr = Z0 * (ar * br + ai * bi) / bd, Zi = Z0 * (ai * br - ar * bi) / bd;
  const e2 = Math.exp(-2 * alpha * lenM);
  const eff = g2 >= 1 ? 0 : e2 * (1 - g2) / (1 - g2 * e2 * e2);
  const swrLoad = Math.sqrt(g2) >= 0.999999 ? 1e6 : (1 + Math.sqrt(g2)) / (1 - Math.sqrt(g2));
  return { Z: [Zr, Zi], lossDb: -10 * Math.log10(Math.max(eff, 1e-12)), swrLine: swrLoad };
}

function swrRef(Z, R0) {
  const [r, x] = Z;
  const nr = r - R0, dr = r + R0;
  const g = Math.sqrt((nr * nr + x * x) / (dr * dr + x * x));
  return g >= 0.999999 ? 1e6 : (1 + g) / (1 - g);
}


if (typeof module !== 'undefined') module.exports = { C0, EPS0, FT, GX, GW, groundGamma, csolve, dipoleZ, ocfZ, lineXform, swrRef };
