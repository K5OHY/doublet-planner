// ---------- Multi-wire solver ----------
// Same thin-wire method of moments as wireZ (mixed-potential EFIE, rooftop basis, Galerkin testing,
// image ground), generalised to any number of wires joined at shared end points. Used to put the
// feedline's outside (common-mode path), the balun choke and the coax shield into the antenna model,
// and to get the currents for radiation patterns.
//
// wires: [{ pts: [[x,y,z],...] metres, radii: [r per piece] }]
// ports: [{ at: [x,y,z], dir: [dx,dy,dz] }]   delta-gap sources at a point where exactly two segments meet
// loads: [{ at: [x,y,z], z: [R,X] }]           lumped series impedance at such a point
// Returns { Y (port admittance, complex nPorts x nPorts as [re,im] pairs), solveCurrents(V) }.

function wiresSolve(f, wires, ground, opts = {}) {
  const k = 2 * Math.PI * f / C0, lam = C0 / f, w = 2 * Math.PI * f;
  const Dmax = opts.dmax || lam / 22;
  // ---- segments
  const A = [], B = [], T = [], Ls = [], Ra = [];
  for (const wr of wires) {
    for (let i = 0; i + 1 < wr.pts.length; i++) {
      const p = wr.pts[i], q = wr.pts[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (len < 1e-9) continue;
      const n = Math.max(1, Math.ceil(len / Dmax)), t = [(q[0] - p[0]) / len, (q[1] - p[1]) / len, (q[2] - p[2]) / len], l = len / n;
      for (let j = 0; j < n; j++) {
        A.push([p[0] + t[0] * l * j, p[1] + t[1] * l * j, p[2] + t[2] * l * j]);
        B.push(j === n - 1 ? q.slice() : [p[0] + t[0] * l * (j + 1), p[1] + t[1] * l * (j + 1), p[2] + t[2] * l * (j + 1)]);
        T.push(t); Ls.push(l); Ra.push(wr.radii[i]);
      }
    }
  }
  const Ns = A.length;
  // ---- nodes: merge coincident end points
  const key = p => p.map(v => Math.round(v * 1e5)).join(',');
  const nodes = new Map();
  const attach = (p, s, end) => { const kk = key(p); if (!nodes.has(kk)) nodes.set(kk, []); nodes.get(kk).push({ s, end }); };
  for (let s = 0; s < Ns; s++) { attach(A[s], s, 'A'); attach(B[s], s, 'B'); }
  // ---- basis functions: each a pair of half-rooftops {s, x (1 = rising, i.e. node at B end), sg (current sign along t), dv (divergence)}
  const basis = [], nodeBasis = new Map();
  for (const [kk, att] of nodes) {
    if (att.length < 2) continue;
    const a = att[0];
    const inHalf = { s: a.s, x: a.end === 'B' ? 1 : 0, sg: a.end === 'B' ? 1 : -1, dv: 1 / Ls[a.s] };
    const list = [];
    for (let j = 1; j < att.length; j++) {
      const b = att[j];
      const outHalf = { s: b.s, x: b.end === 'B' ? 1 : 0, sg: b.end === 'A' ? 1 : -1, dv: -1 / Ls[b.s] };
      list.push(basis.length); basis.push([inHalf, outHalf]);
    }
    nodeBasis.set(kk, list);
  }
  const Nb = basis.length;
  const [gr, gi] = groundGamma(f, ground), hasImg = gr !== 0 || gi !== 0;
  // ---- segment-pair moments (same quadrature as wireZ)
  const NM = Ns * Ns;
  const mk = () => ({ r00: new Float64Array(NM), i00: new Float64Array(NM), r10: new Float64Array(NM), i10: new Float64Array(NM), r01: new Float64Array(NM), i01: new Float64Array(NM), r11: new Float64Array(NM), i11: new Float64Array(NM) });
  const D = mk(), I = hasImg ? mk() : null;
  const inv4pi = 1 / (4 * Math.PI);
  function pair(M, idx, p, Aq, tq, lq, aq) {
    const lp = Ls[p], Ap = A[p], tp = T[p];
    const cx = Ap[0] + tp[0] * lp / 2 - (Aq[0] + tq[0] * lq / 2), cy = Ap[1] + tp[1] * lp / 2 - (Aq[1] + tq[1] * lq / 2), cz = Ap[2] + tp[2] * lp / 2 - (Aq[2] + tq[2] * lq / 2);
    const dist = Math.hypot(cx, cy, cz), near = dist < 2.5 * Math.max(lp, lq);
    const GXo = near ? GX : G4X, GWo = near ? GW : G4W;
    let s00r = 0, s00i = 0, s10r = 0, s10i = 0, s01r = 0, s01i = 0, s11r = 0, s11i = 0;
    for (let a = 0; a < GXo.length; a++) {
      const up = lp * (1 + GXo[a]) / 2, wp = GWo[a] * lp / 2, sp = up / lp;
      const ox = Ap[0] + tp[0] * up, oy = Ap[1] + tp[1] * up, oz = Ap[2] + tp[2] * up;
      let i0r = 0, i0i = 0, i1r = 0, i1i = 0;
      if (near) {
        const dx = ox - Aq[0], dy = oy - Aq[1], dz = oz - Aq[2];
        const u0 = dx * tq[0] + dy * tq[1] + dz * tq[2];
        const rho2 = Math.max(dx * dx + dy * dy + dz * dz - u0 * u0, 0) + aq * aq, rho = Math.sqrt(rho2);
        const S0 = Math.asinh((lq - u0) / rho) + Math.asinh(u0 / rho);
        const S1 = Math.sqrt((lq - u0) ** 2 + rho2) - Math.sqrt(u0 * u0 + rho2) + u0 * S0;
        i0r += S0; i1r += S1 / lq;
        for (let b = 0; b < 8; b++) {
          const uq = lq * (1 + GX[b]) / 2, wq = GW[b] * lq / 2;
          const ex = ox - Aq[0] - tq[0] * uq, ey = oy - Aq[1] - tq[1] * uq, ez = oz - Aq[2] - tq[2] * uq;
          const R = Math.sqrt(ex * ex + ey * ey + ez * ez + aq * aq), kr = k * R;
          let gr_, gi_;
          if (kr < 1e-3) { gr_ = -kr * kr / 2 / R; gi_ = -k + kr * kr * k / 6; } else { gr_ = (Math.cos(kr) - 1) / R; gi_ = -Math.sin(kr) / R; }
          i0r += wq * gr_; i0i += wq * gi_; i1r += wq * gr_ * uq / lq; i1i += wq * gi_ * uq / lq;
        }
      } else {
        for (let b = 0; b < 4; b++) {
          const uq = lq * (1 + G4X[b]) / 2, wq = G4W[b] * lq / 2;
          const ex = ox - Aq[0] - tq[0] * uq, ey = oy - Aq[1] - tq[1] * uq, ez = oz - Aq[2] - tq[2] * uq;
          const R = Math.sqrt(ex * ex + ey * ey + ez * ez + aq * aq), kr = k * R;
          const gr_ = Math.cos(kr) / R, gi_ = -Math.sin(kr) / R;
          i0r += wq * gr_; i0i += wq * gi_; i1r += wq * gr_ * uq / lq; i1i += wq * gi_ * uq / lq;
        }
      }
      s00r += wp * i0r; s00i += wp * i0i; s01r += wp * i1r; s01i += wp * i1i;
      s10r += wp * sp * i0r; s10i += wp * sp * i0i; s11r += wp * sp * i1r; s11i += wp * sp * i1i;
    }
    M.r00[idx] = s00r * inv4pi; M.i00[idx] = s00i * inv4pi; M.r10[idx] = s10r * inv4pi; M.i10[idx] = s10i * inv4pi;
    M.r01[idx] = s01r * inv4pi; M.i01[idx] = s01i * inv4pi; M.r11[idx] = s11r * inv4pi; M.i11[idx] = s11i * inv4pi;
  }
  const mirror = (M, i, j) => { M.r00[j] = M.r00[i]; M.i00[j] = M.i00[i]; M.r11[j] = M.r11[i]; M.i11[j] = M.i11[i]; M.r10[j] = M.r01[i]; M.i10[j] = M.i01[i]; M.r01[j] = M.r10[i]; M.i01[j] = M.i10[i]; };
  for (let p = 0; p < Ns; p++) for (let q = p; q < Ns; q++) {
    pair(D, p * Ns + q, p, A[q], T[q], Ls[q], Ra[q]);
    if (q > p) mirror(D, p * Ns + q, q * Ns + p);
    if (hasImg) {
      pair(I, p * Ns + q, p, [A[q][0], A[q][1], -A[q][2]], [T[q][0], T[q][1], -T[q][2]], Ls[q], Ra[q]);
      if (q > p) mirror(I, p * Ns + q, q * Ns + p);
    }
  }
  const mom = (M, idx, x, y) => {
    if (x && y) return [M.r11[idx], M.i11[idx]];
    if (x && !y) return [M.r10[idx] - M.r11[idx], M.i10[idx] - M.i11[idx]];
    if (!x && y) return [M.r01[idx] - M.r11[idx], M.i01[idx] - M.i11[idx]];
    return [M.r00[idx] - M.r10[idx] - M.r01[idx] + M.r11[idx], M.i00[idx] - M.i10[idx] - M.i01[idx] + M.i11[idx]];
  };
  // ---- assemble
  const Zr = new Float64Array(Nb * Nb), Zi = new Float64Array(Nb * Nb);
  const cA = w * MU0, cP = 1 / (w * EPS0);
  for (let m = 0; m < Nb; m++) for (let n = 0; n < Nb; n++) {
    let vr = 0, vi = 0, sr = 0, si = 0;
    for (const hp of basis[m]) for (const hq of basis[n]) {
      const p = hp.s, q = hq.s, idx = p * Ns + q, tp = T[p], tq = T[q], sg = hp.sg * hq.sg;
      const dot = sg * (tp[0] * tq[0] + tp[1] * tq[1] + tp[2] * tq[2]);
      const [ar, ai] = mom(D, idx, hp.x, hq.x);
      vr += dot * ar; vi += dot * ai;
      const dd = hp.dv * hq.dv;
      sr += dd * D.r00[idx]; si += dd * D.i00[idx];
      if (hasImg) {
        const doti = sg * (tp[0] * tq[0] + tp[1] * tq[1] - tp[2] * tq[2]);
        const [br, bi] = mom(I, idx, hp.x, hq.x);
        vr += doti * (gr * br - gi * bi); vi += doti * (gr * bi + gi * br);
        const s0r = I.r00[idx], s0i = I.i00[idx];
        sr += dd * (gr * s0r - gi * s0i); si += dd * (gr * s0i + gi * s0r);
      }
    }
    Zr[m * Nb + n] = -cA * vi + cP * si;
    Zi[m * Nb + n] = cA * vr - cP * sr;
  }
  // ---- ports and loads: find the single basis at a 2-segment node, and its sign relative to dir
  function basisAt(pt, dir) {
    const list = nodeBasis.get(key(pt));
    if (!list || list.length !== 1) throw new Error('port/load must sit where exactly two segments meet: ' + pt.map(v => v.toFixed(3)));
    const b = list[0], h = basis[b][1], t = T[h.s];
    const sgn = dir ? Math.sign(h.sg * (t[0] * dir[0] + t[1] * dir[1] + t[2] * dir[2])) || 1 : 1;
    return { b, sgn };
  }
  for (const L of (opts.loads || [])) { const { b } = basisAt(L.at); Zr[b * Nb + b] += L.z[0]; Zi[b * Nb + b] += L.z[1]; }
  const ports = (opts.ports || []).map(P => basisAt(P.at, P.dir));
  // ---- LU factorisation (partial pivoting), reused for every right-hand side
  const piv = new Int32Array(Nb);
  for (let col = 0; col < Nb; col++) {
    let p = col, best = -1;
    for (let r = col; r < Nb; r++) { const v = Zr[r * Nb + col] ** 2 + Zi[r * Nb + col] ** 2; if (v > best) { best = v; p = r; } }
    piv[col] = p;
    if (p !== col) for (let c = 0; c < Nb; c++) {
      let t = Zr[p * Nb + c]; Zr[p * Nb + c] = Zr[col * Nb + c]; Zr[col * Nb + c] = t;
      t = Zi[p * Nb + c]; Zi[p * Nb + c] = Zi[col * Nb + c]; Zi[col * Nb + c] = t;
    }
    const pr = Zr[col * Nb + col], pi = Zi[col * Nb + col], pd = pr * pr + pi * pi;
    for (let r = col + 1; r < Nb; r++) {
      const er = Zr[r * Nb + col], ei = Zi[r * Nb + col];
      if (er === 0 && ei === 0) continue;
      const fr = (er * pr + ei * pi) / pd, fi = (ei * pr - er * pi) / pd;
      Zr[r * Nb + col] = fr; Zi[r * Nb + col] = fi;
      for (let c = col + 1; c < Nb; c++) {
        const ar = Zr[col * Nb + c], ai = Zi[col * Nb + c];
        Zr[r * Nb + c] -= fr * ar - fi * ai; Zi[r * Nb + c] -= fr * ai + fi * ar;
      }
    }
  }
  function luSolve(br0, bi0) {
    const xr = Float64Array.from(br0), xi = Float64Array.from(bi0);
    for (let col = 0; col < Nb; col++) {
      const p = piv[col];
      if (p !== col) { let t = xr[p]; xr[p] = xr[col]; xr[col] = t; t = xi[p]; xi[p] = xi[col]; xi[col] = t; }
    }
    for (let col = 0; col < Nb; col++) {
      for (let r = col + 1; r < Nb; r++) {
        const fr = Zr[r * Nb + col], fi = Zi[r * Nb + col];
        if (fr === 0 && fi === 0) continue;
        xr[r] -= fr * xr[col] - fi * xi[col]; xi[r] -= fr * xi[col] + fi * xr[col];
      }
    }
    for (let r = Nb - 1; r >= 0; r--) {
      let sr = xr[r], si = xi[r];
      for (let c = r + 1; c < Nb; c++) { const ar = Zr[r * Nb + c], ai = Zi[r * Nb + c]; sr -= ar * xr[c] - ai * xi[c]; si -= ar * xi[c] + ai * xr[c]; }
      const pr = Zr[r * Nb + r], pi = Zi[r * Nb + r], pd = pr * pr + pi * pi;
      xr[r] = (sr * pr + si * pi) / pd; xi[r] = (si * pr - sr * pi) / pd;
    }
    return [xr, xi];
  }
  // V: [[re,im] per port] -> basis currents
  function solveCurrents(V) {
    const br = new Float64Array(Nb), bi = new Float64Array(Nb);
    ports.forEach((P, i) => { br[P.b] += P.sgn * V[i][0]; bi[P.b] += P.sgn * V[i][1]; });
    const [xr, xi] = luSolve(br, bi);
    const portI = ports.map(P => [P.sgn * xr[P.b], P.sgn * xi[P.b]]);
    // current at both ends of each segment, along +t
    const Iseg = Array.from({ length: Ns }, () => [0, 0, 0, 0]);   // [IAr, IAi, IBr, IBi]
    basis.forEach((hs, n) => hs.forEach(h => { const o = h.x ? 2 : 0; Iseg[h.s][o] += h.sg * xr[n]; Iseg[h.s][o + 1] += h.sg * xi[n]; }));
    return { portI, Iseg };
  }
  const Y = ports.map(() => []);
  ports.forEach((_, j) => {
    const V = ports.map((__, i) => [i === j ? 1 : 0, 0]);
    solveCurrents(V).portI.forEach((c, i) => { Y[i][j] = c; });
  });
  return { Y, solveCurrents, segs: { A, B, T, Ls }, k };
}

// Far field of the solved currents. th, ph in radians (th from zenith).
// Returns E-field factors [Eth_re, Eth_im, Eph_re, Eph_im] scaled so that U = (|Eth|^2 + |Eph|^2) / (2 eta), r = 1.
// Ground reflection by plane-wave Fresnel coefficients (as in NEC's far field); nothing below the horizon over ground.
function farField(sol, cur, th, ph, ground, f) {
  const { A, T, Ls } = sol.segs, k = sol.k, Iseg = cur.Iseg, w = 2 * Math.PI * f;
  const st = Math.sin(th), ct = Math.cos(th), sp = Math.sin(ph), cp = Math.cos(ph);
  const rh = [st * cp, st * sp, ct], thv = [ct * cp, ct * sp, -st], phv = [-sp, cp, 0];
  const img = ground.type !== 'free';
  const acc = (zs) => {   // zs = +1 direct, -1 PEC image (position z -> -z, current horizontal reversed, vertical kept)
    let ar = 0, ai = 0, br = 0, bi = 0;
    for (let s = 0; s < A.length; s++) {
      const t = zs > 0 ? T[s] : [-T[s][0], -T[s][1], T[s][2]];
      const tt = t[0] * thv[0] + t[1] * thv[1] + t[2] * thv[2], tp = t[0] * phv[0] + t[1] * phv[1] + t[2] * phv[2];
      if (Math.abs(tt) < 1e-15 && Math.abs(tp) < 1e-15) continue;
      const l = Ls[s], [IAr, IAi, IBr, IBi] = Iseg[s];
      let sr = 0, si = 0;
      for (let g = 0; g < 4; g++) {
        const u = l * (1 + G4X[g]) / 2, wg = G4W[g] * l / 2, x = u / l;
        const px = A[s][0] + T[s][0] * u, py = A[s][1] + T[s][1] * u, pz = zs * (A[s][2] + T[s][2] * u);
        const ph_ = k * (rh[0] * px + rh[1] * py + rh[2] * pz), c = Math.cos(ph_), sn = Math.sin(ph_);
        const ir = IAr * (1 - x) + IBr * x, ii = IAi * (1 - x) + IBi * x;
        sr += wg * (ir * c - ii * sn); si += wg * (ir * sn + ii * c);
      }
      ar += tt * sr; ai += tt * si; br += tp * sr; bi += tp * si;
    }
    return [ar, ai, br, bi];
  };
  let [ar, ai, br, bi] = acc(1);
  if (img) {
    if (ct < 0) return [0, 0, 0, 0];
    const [Rv, Rh] = fresnel(ct, ground, f);
    const [cr, ci, dr, di] = acc(-1);
    // theta part gets Rv (PEC = +1); phi part gets -Rh (PEC = -1 -> +1 on the PEC image field)
    ar += Rv[0] * cr - Rv[1] * ci; ai += Rv[0] * ci + Rv[1] * cr;
    br += -(Rh[0] * dr - Rh[1] * di); bi += -(Rh[0] * di + Rh[1] * dr);
  }
  const s = w * MU0 / (4 * Math.PI);   // |E| r = (w mu / 4 pi) |F|; the -j phase is dropped
  return [s * ar, s * ai, s * br, s * bi];
}
// Plane-wave reflection coefficients at elevation sin(psi) = cos(theta).
function fresnel(sinPsi, ground, f) {
  if (ground.type === 'perfect') return [[1, 0], [-1, 0]];
  const er = ground.er, ei = -ground.sigma / (2 * Math.PI * f * EPS0);
  const cos2 = 1 - sinPsi * sinPsi;
  // root = sqrt(eps - cos^2)
  const xr = er - cos2, xi = ei, m = Math.hypot(xr, xi), rr = Math.sqrt((m + xr) / 2), ri = Math.sign(xi) * Math.sqrt((m - xr) / 2);
  const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const Rh = div([sinPsi - rr, -ri], [sinPsi + rr, ri]);
  const es = [er * sinPsi, ei * sinPsi];
  const Rv = div([es[0] - rr, es[1] - ri], [es[0] + rr, es[1] + ri]);
  return [Rv, Rh];
}
if (typeof module !== 'undefined') module.exports = { wiresSolve, farField, fresnel };
