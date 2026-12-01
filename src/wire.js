// ---------- General wire solver ----------
// Thin-wire method of moments for one bent wire (a polyline) with a delta-gap feed at one of its vertices.
// Mixed-potential EFIE, Galerkin testing, triangle (rooftop) basis on every interior node.
// The 1/R part of the kernel is integrated analytically along the source segment; the rest by Gauss quadrature.
// Ground: image wire scaled by the normal-incidence Fresnel coefficient (same treatment as the straight solver).
const MU0 = 4e-7 * Math.PI;
const G4X = [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526];
const G4W = [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538];

// pts: [[x,y,z],...] metres; radii: radius per piece (pts.length-1); feedVertex: index of the fed vertex
function wireZ(f, pts, radii, feedVertex, ground) {
  const k = 2 * Math.PI * f / C0, lam = C0 / f, w = 2 * Math.PI * f;
  let total = 0; for (let i = 0; i + 1 < pts.length; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]);
  const Dmax = Math.min(lam / 22, total / 26);
  // ---- segments
  const A = [], B = [], T = [], Ls = [], Ra = [];
  let feedNode = -1;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    if (len < 1e-9) continue;
    if (i === feedVertex) feedNode = A.length - 1;          // node after the last segment of the previous piece
    const n = Math.max(1, Math.ceil(len / Dmax)), t = [(q[0] - p[0]) / len, (q[1] - p[1]) / len, (q[2] - p[2]) / len], l = len / n;
    for (let j = 0; j < n; j++) {
      A.push([p[0] + t[0] * l * j, p[1] + t[1] * l * j, p[2] + t[2] * l * j]);
      B.push([p[0] + t[0] * l * (j + 1), p[1] + t[1] * l * (j + 1), p[2] + t[2] * l * (j + 1)]);
      T.push(t); Ls.push(l); Ra.push(radii[i]);
    }
  }
  const Ns = A.length, Nb = Ns - 1;
  if (feedNode < 0 || feedNode >= Nb) throw new Error('feed vertex must be an interior vertex');
  const [gr, gi] = groundGamma(f, ground), hasImg = gr !== 0 || gi !== 0;
  // ---- segment-pair moments: M00, M10, M01, M11 (complex), direct and image
  const NM = Ns * Ns;
  const mk = () => ({ r00: new Float64Array(NM), i00: new Float64Array(NM), r10: new Float64Array(NM), i10: new Float64Array(NM), r01: new Float64Array(NM), i01: new Float64Array(NM), r11: new Float64Array(NM), i11: new Float64Array(NM) });
  const D = mk(), I = hasImg ? mk() : null;
  const inv4pi = 1 / (4 * Math.PI);
  function pair(M, idx, p, Aq, tq, lq, aq) {
    // test segment p (outer), source segment q given by start Aq, direction tq, length lq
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
        // static part analytic: int du / R and int u du / R
        const dx = ox - Aq[0], dy = oy - Aq[1], dz = oz - Aq[2];
        const u0 = dx * tq[0] + dy * tq[1] + dz * tq[2];
        const rho2 = Math.max(dx * dx + dy * dy + dz * dz - u0 * u0, 0) + aq * aq, rho = Math.sqrt(rho2);
        const S0 = Math.asinh((lq - u0) / rho) + Math.asinh(u0 / rho);
        const S1 = Math.sqrt((lq - u0) ** 2 + rho2) - Math.sqrt(u0 * u0 + rho2) + u0 * S0;
        i0r += S0; i1r += S1 / lq;
        // smooth part numeric: (e^{-jkR}-1)/R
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
  // The moments are symmetric: M(p,q) equals M(q,p) with the two shape moments swapped.
  const mirror = (M, i, j) => { M.r00[j] = M.r00[i]; M.i00[j] = M.i00[i]; M.r11[j] = M.r11[i]; M.i11[j] = M.i11[i]; M.r10[j] = M.r01[i]; M.i10[j] = M.i01[i]; M.r01[j] = M.r10[i]; M.i01[j] = M.i10[i]; };
  for (let p = 0; p < Ns; p++) for (let q = p; q < Ns; q++) {
    pair(D, p * Ns + q, p, A[q], T[q], Ls[q], Ra[q]);
    if (q > p) mirror(D, p * Ns + q, q * Ns + p);
    if (hasImg) {
      pair(I, p * Ns + q, p, [A[q][0], A[q][1], -A[q][2]], [T[q][0], T[q][1], -T[q][2]], Ls[q], Ra[q]);
      if (q > p) mirror(I, p * Ns + q, q * Ns + p);
    }
  }
  // ---- assemble basis matrix
  const Zr = new Float64Array(Nb * Nb), Zi = new Float64Array(Nb * Nb);
  const cA = w * MU0, cP = 1 / (w * EPS0);   // jωμ and 1/(jωε) = -j/(ωε)
  // shape moment: x shape on p (0 = falling, 1 = rising), y on q
  const mom = (M, idx, x, y) => {
    const m00r = M.r00[idx], m00i = M.i00[idx], m10r = M.r10[idx], m10i = M.i10[idx], m01r = M.r01[idx], m01i = M.i01[idx], m11r = M.r11[idx], m11i = M.i11[idx];
    if (x && y) return [m11r, m11i];
    if (x && !y) return [m10r - m11r, m10i - m11i];
    if (!x && y) return [m01r - m11r, m01i - m11i];
    return [m00r - m10r - m01r + m11r, m00i - m10i - m01i + m11i];
  };
  for (let m = 0; m < Nb; m++) for (let n = 0; n < Nb; n++) {
    let vr = 0, vi = 0, sr = 0, si = 0;   // vector (A) and scalar (phi) sums
    for (const [p, x, dp] of [[m, 1, 1 / Ls[m]], [m + 1, 0, -1 / Ls[m + 1]]]) {
      for (const [q, y, dq] of [[n, 1, 1 / Ls[n]], [n + 1, 0, -1 / Ls[n + 1]]]) {
        const idx = p * Ns + q, tp = T[p], tq = T[q];
        const dot = tp[0] * tq[0] + tp[1] * tq[1] + tp[2] * tq[2];
        const [ar, ai] = mom(D, idx, x, y);
        vr += dot * ar; vi += dot * ai;
        sr += dp * dq * D.r00[idx]; si += dp * dq * D.i00[idx];
        if (hasImg) {
          const doti = tp[0] * tq[0] + tp[1] * tq[1] - tp[2] * tq[2];
          const [br, bi] = mom(I, idx, x, y);
          // multiply by Gamma
          vr += doti * (gr * br - gi * bi); vi += doti * (gr * bi + gi * br);
          const s0r = I.r00[idx], s0i = I.i00[idx];
          sr += dp * dq * (gr * s0r - gi * s0i); si += dp * dq * (gr * s0i + gi * s0r);
        }
      }
    }
    // Z = j cA * V  + (-j cP) * S
    Zr[m * Nb + n] = -cA * vi + cP * si;
    Zi[m * Nb + n] = cA * vr - cP * sr;
  }
  const br = new Float64Array(Nb), bi = new Float64Array(Nb); br[feedNode] = 1;
  const x = csolve(Zr, Zi, br, bi, Nb);
  const Ir = x[0][feedNode], Ii = x[1][feedNode], den = Ir * Ir + Ii * Ii;
  return [Ir / den, -Ii / den];
}
if (typeof module !== 'undefined') module.exports = { wireZ, MU0, G4X, G4W };
