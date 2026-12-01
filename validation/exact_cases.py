# Reference values from the independent exact-kernel solver (exact.py) for straight wires with
# tapered and stepped radius, where NEC-2 is known to be unreliable. Writes exact_ref.json.
import json
from exact import solve
h = 3.6
taper = lambda x, n=5: 0.005 + (0.00185 - 0.005) * (min(int(abs(x) / h * n), n - 1) + 0.5) / n
step = lambda x: 0.004 if abs(x) < 2.6 else 0.0005
cases = {
  'uniform5mm': (lambda x: 0.005, [14.175]),
  'uniform1.85mm': (lambda x: 0.00185, [14.175]),
  'taper5to1.85mm': (taper, [10.1, 14.175, 18.118]),
  'step4to0.5mm': (step, [14.175, 21.2, 28.5]),
}
out = {}
for name, (rf, freqs) in cases.items():
    out[name] = {'freqs': freqs, 'z': [[z.real, z.imag] for z in (solve(f * 1e6, h, rf, 120) for f in freqs)]}
    print(name, out[name]['z'])
json.dump({'half_length_m': h, 'cases': out}, open('exact_ref.json', 'w'), indent=1)
