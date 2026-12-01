# Doublet Feedline Planner

A single-page web tool by K5OHY for planning doublet, dipole, inverted-V, off-center-fed and whip-dipole antennas. It shows which bands a given tuner can match, where the power is lost (feedline, balun, coax, tuner), compares 1:1, 4:1 and 6:1 baluns, finds the best element and feedline lengths, and exports an MMANA-GAL model.

## Layout

| Path | What it is |
|---|---|
| `src/core.js` | Constants, ground reflection, complex solver, fast straight-wire Hallén solver (`ocfZ`), lossy transmission line (`lineXform`), SWR |
| `src/wire.js` | General bent-wire method-of-moments solver (`wireZ`): mixed-potential EFIE, rooftop basis, image ground. Handles tapered whips, droop, end wires |
| `src/tuner.js` | L-network tuner loss estimate |
| `src/app.js` | UI logic: presets, geometry builder, feed chain (balun loss model, line, coax), band board, jumper helper, design finder, feedline map, SWR chart, .s1p overlay, cut list, MMANA export |
| `src/head.html`, `src/body.html` | Styles and markup |
| `build.sh` | Joins everything into `dist/index.html` (one self-contained file) |
| `tests/` | Node scripts used during development (solver checks, balun loss study) |
| `validation/` | NEC-2 reference cases (PyNEC) and results used to check `wireZ` |
| `docs/` | Example MMANA-GAL models |

## Build and run

    ./build.sh
    open dist/index.html     # or serve with: python3 -m http.server -d dist

No dependencies; the page loads only Google Fonts.

## Accuracy (wireZ vs NEC-2)

- Straight wires: within about 1 %
- Inverted-V 88 ft / 44 ft, free space and Sommerfeld ground: about 3–5 %
- Tapered whip plus thin hanging wire: median about 4 %, worst about 10 %

To rerun the NEC side: `pip install PyNEC` then `python3 validation/cases.py` / `nec_run.py` / `taper.py`.

## Balun loss model

The balun is modeled as an ideal transformer with a shunt loss resistance Rp and magnetizing inductance Lm on its antenna side:

| Setting | Rp | Lm |
|---|---|---|
| Ideal | none | none |
| Low loss | 4000 Ω | 80 µH |
| Typical | 1500 Ω | 30 µH |
| Lossy | 800 Ω | 20 µH |

"Lossy" reproduces the on-air result for the 12 + 17 ft (+3 ft hanging) OCF whip on 10 m of 450 Ω line with a 4:1: an autotuner matches 40–10 m, and 40 m and 30 m lose most of their power in the balun.

## Not modeled

Common-mode current on the feedline, nearby objects, the mast, wire sag.

## Ideas / to do

- Measured NanoVNA data to calibrate balun loss per user
- Radiation pattern / gain view
- Host on GitHub Pages
