# Doublet Feedline Planner

A single-page web tool by K5OHY for planning doublet, dipole, inverted-V, off-center-fed and whip-dipole antennas. It shows which bands a given tuner can match, where the power is lost (feedline, balun, coax, tuner), compares 1:1, 4:1 and 6:1 baluns, finds the best element and feedline lengths, and exports an MMANA-GAL model.

**Try it:** https://k5ohy.github.io/doublet-planner/dist/ (runs in your browser, nothing to install). You can also download `dist/index.html` and open it directly.

## Layout

| Path | What it is |
|---|---|
| `src/core.js` | Constants, ground reflection, complex solver, fast straight-wire Hallén solver (`ocfZ`), lossy transmission line (`lineXform`), SWR |
| `src/wire.js` | General bent-wire method-of-moments solver (`wireZ`): mixed-potential EFIE, rooftop basis, image ground. Handles tapered whips, droop, end wires |
| `src/wires.js` | Same solver for several joined wires (`wiresSolve`), with ports and lumped loads, plus the far field (`farField`). Used for the feedline's outside and for radiation patterns |
| `src/tuner.js` | L-network tuner loss estimate |
| `src/app.js` | UI logic: presets, geometry builder, feed chain (balun loss model, line, coax), band board, jumper helper, design finder, feedline map, SWR chart, .s1p overlay, cut list, MMANA export |
| `src/head.html`, `src/body.html` | Styles and markup |
| `build.sh` | Joins everything into `dist/index.html` (one self-contained file) |
| `tests/` | `run.js` is the pass/fail suite (`node tests/run.js`). The other scripts are development studies |
| `validation/` | Reference data: an independent exact-kernel solver (`exact.py`) for tapered and stepped wires, NEC-2 (PyNEC) patterns and a feedline common-mode study, plus the older NEC-2 cases |
| `docs/` | Example MMANA-GAL models |

## Build and run

    ./build.sh
    node tests/run.js        # 27 checks
    open dist/index.html     # or serve with: python3 -m http.server -d dist

No dependencies; the page loads only Google Fonts.

## Accuracy

- **Antenna impedance (`wireZ`):** within 2 % of an independent exact-kernel solver (`validation/exact.py`) on uniform, tapered and stepped-radius wires, and within about 1 % of converged NEC-2 on uniform wires.
- **NEC-2 is not a valid reference for tapered or stepped elements** such as telescoping whips. It drifts with segment size and disagrees with both other solvers by up to 40 %. The older whip comparisons in `validation/` (`cases.py`, `taper.py`) show NEC-2's error, not wireZ's. The 0.12 m segments used there also left the inverted-V references 3–5 % off NEC's own converged answer.
- **Ground:** a Fresnel-scaled image. It's within a few % of NEC-2 Sommerfeld ground for wires above about 10 ft, and reads 15–20 % low in R for wires that come down near the ground.
- **Patterns:** within 0.35 dB of NEC-2. Radiated power equals input power to 0.1 % in free space.
- **Feedline outside (common mode):** the line is a wire (common mode) plus a transmission line (differential). Compared with NEC-2 modelling 450 Ω line as two real wires, SWR at the tuner is within about 20 % on 40–10 m, while the old ideal-line method was off by up to 5×. NEC moves 10–20 % between segment sizes on the same case.
- **Window line:** modelled at Z0 390 Ω and 0.045√f + 0.0012f dB/100 ft, which matches N7WS's measurements of Wireman 551–554 (359–405 Ω, 0.33–0.41 dB/100 ft dry at 50 MHz, 5–6 dB/100 ft wet).
- **VF sensitivity:** the band tiles show the SWR for a ±3 % velocity-factor error.

To rerun the references: `pip install PyNEC numpy scipy`, then `python3 validation/exact_cases.py`, `rp_nec.py` and `feedline_nec.py`.

## Balun loss model

The balun is modeled as an ideal transformer with a shunt loss resistance Rp and magnetizing inductance Lm on its antenna side:

| Setting | Rp | Lm |
|---|---|---|
| Ideal | none | none |
| Low loss | 4000 Ω | 80 µH |
| Typical | 1500 Ω | 30 µH |
| Lossy | 800 Ω | 20 µH |

These values are estimates. The earlier claim that "Lossy" reproduces the whip dipole on the air did not hold up: it puts 14–16 dB of loss in the balun on 40 m and 30 m, which is more than 95 W of heat at 100 W. The autotuner match is explained by feedline common mode and the tuner itself. Calibrate against a NanoVNA sweep instead.

## Not modeled

Nearby objects, the mast, wire sag, loss in the whip metal and its joints. The current balun's common-mode choking is a fixed 1 kΩ.

## Ideas / to do

- Measured NanoVNA data to calibrate balun loss per user
- Host on GitHub Pages
