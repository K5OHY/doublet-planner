// Build the antenna polyline. Legs measured from the feed point along the element.
// leg = {len (ft), droop (deg below horizontal), tail (ft), tailAng (deg below horizontal), whip (bool)}
const WHIP_R0 = 0.005, WHIP_R1 = 0.0015;   // tapered telescoping whip, radius at base and tip (m)
function buildGeom(g) {
  const FTm = 0.3048, H = g.ht * FTm;
  function leg(L, side) {
    const pts = [], radii = [];
    const d = L.droop * Math.PI / 180, len = L.len * FTm;
    const dir = [0, side * Math.cos(d), -Math.sin(d)];
    const nPieces = L.whip ? 5 : 1;
    for (let i = 1; i <= nPieces; i++) {
      pts.push([0, dir[1] * len * i / nPieces, H + dir[2] * len * i / nPieces]);
      radii.push(L.whip ? WHIP_R0 + (WHIP_R1 - WHIP_R0) * (i - 0.5) / nPieces : g.radius);
    }
    if (L.tail > 0) {
      const ta = L.tailAng * Math.PI / 180, tl = L.tail * FTm, tip = pts[pts.length - 1];
      pts.push([0, tip[1] + side * Math.cos(ta) * tl, tip[2] - Math.sin(ta) * tl]);
      radii.push(g.tailRadius || g.radius);
    }
    return { pts, radii };
  }
  const A = leg(g.legA, -1), B = leg(g.legB, 1);
  const pts = [...A.pts.slice().reverse(), [0, 0, H], ...B.pts];
  const radii = [...A.radii.slice().reverse(), ...B.radii];
  return { pts, radii, feed: A.pts.length };
}
if (typeof module !== 'undefined') module.exports = { buildGeom };
