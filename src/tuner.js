// ---------- Tuner loss estimate ----------
const R0T = 50;
// Autotuner: series L with a shunt C switchable to either side (L-network).
function lnetMatch(Z, f, t) {
  const w = 2 * Math.PI * f, [R, X] = Z;
  if (R <= 0) return { ok: false, eff: 0 };
  let best = null;
  const consider = (Lval, Cval, eff, side) => {
    if (Lval < -1e-12 || Lval > t.Lmax || Cval > t.Cmax) return;
    if (Cval < t.Cmin && Cval > 1e-14) return;   // stray capacitance floor
    if (!best || eff > best.eff) best = { ok: true, eff, L: Lval, C: Cval, side };
  };
  // (a) shunt C across load, series L toward 50 ohm side: needs Re(Y) <= 1/50
  const m2 = R * R + X * X, G = R / m2, B = -X / m2;
  if (G <= 1 / R0T) {
    const r = Math.sqrt(Math.max(0, G / R0T - G * G));
    for (const Bp of [r, -r]) {
      const B1 = Bp - B;                       // shunt susceptance (needs C: B1 >= 0)
      const d = G * G + Bp * Bp, Xp = -Bp / d; // Z' = 50 + jXp
      const X2 = -Xp;                          // series reactance (needs L: X2 >= 0)
      if (B1 < -1e-9 || X2 < -1e-9) continue;
      const L = X2 / w, rl = X2 / t.Q;
      consider(L, B1 / w, R0T / (R0T + rl), 'antenna');
    }
  }
  // (b) series L at load, shunt C on 50 ohm side: needs R <= 50
  if (R <= R0T) {
    const r = Math.sqrt(Math.max(0, R0T * R - R * R));
    for (const Xp of [r, -r]) {
      const X1 = Xp - X;                       // series (needs L)
      const d = R * R + Xp * Xp, Bpp = -Xp / d;
      const B2 = -Bpp;                         // shunt (needs C)
      if (X1 < -1e-9 || B2 < -1e-9) continue;
      const rl = X1 / t.Q;
      consider(X1 / w, B2 / w, R / (R + rl), 'radio');
    }
  }
  return best || { ok: false, eff: 0 };
}

// Loss in a well-built L-network tuner (inductor Q = 100) matching Z to 50 ohms, in dB.
const IDEAL_TUNER = { Lmax: Infinity, Cmin: 0, Cmax: Infinity, Q: 100 };
function tunerLossDb(Z, f) {
  if (swrRef(Z, 50) <= 1.3) return 0;
  const m = lnetMatch(Z, f, IDEAL_TUNER);
  return m.ok ? -10 * Math.log10(m.eff) : 3;
}
