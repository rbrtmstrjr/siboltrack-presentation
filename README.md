# SibolTrack pitch deck

This is the live pitch for the DICT AI Innovation Challenge 2026 (MIMAROPA, AIC-R4B-014 ReGrow Marinduque) by Team Agent 007.

> **Status (4 Dec 2026):** presented at the pitch on 2 Dec 2026; this is the deck as shown (last change a423e7a). The deck describes the product as of the pitch. For what the product does now, read `AGENTS.md` in the app repo (`rbrtmstrjr/siboltrack-app`) and in the dashboard repo (`rbrtmstrjr/siboltrack-dashboard`). Features added after 2 Dec (such as the typhoon track chart) are not in the deck.

- **Contents:** a 30-second opening ad (unnumbered intro, `assets/video/`), 14 main slides and an unnumbered end card (SibolTrack × DENR, the challenge), a 3-minute live demo after slide 11, and 14 Q&A slides behind the Q menu.
- **Design:** 1:1 with the approved Figma pages (file "SibolTrack Branding", page `13 Pitch · Pages`).
- **Pattern:** the same build as the FishPin deck. Reveal.js 5.1.0 and GSAP 3.12.5 are vendored, and the fonts are self-hosted.
- **Network:** none needed. It works from a USB stick over `file://`.

## Open it
Double-click `index.html` in Edge or Chrome, then press `F` for fullscreen.

Optional URL modes:
- `?static=1`: final states, no motion.
- `?print-pdf`: printable.

Reduced-motion settings also show the final states.

| Key | What it does |
|---|---|
| → / Space / PgDn on the intro | Plays the ad with sound (browsers allow sound only after a key press). When it ends, the deck moves to the cover by itself; → while it plays skips to the cover |
| → / Space / PgDn | Next. Stops on the end card after slide 14, so the clicker never walks into the Q&A slides |
| ← / PgUp | Previous |
| `D` | Jump to the demo slide (11) and back to where you were |
| `Q` | Q&A menu (14 pages). `Esc` returns to the main slide you left |
| `T` / `R` | Timer against the 10-minute slot (amber at 8:00, red at 9:30) / restart it |
| `S` | Speaker notes window (notes, next slide, clock) |
| `B` | Black screen |
| `H` | Help |

You can click Sibol on any slide: he hops and repeats his line.
- **Slide 07:** click the fake-GPS card to replay the flag.
- **Slide 08:** click the scratch test to replay the decision moment.

## Running order (10 min slot)
0. Intro ad: 0:30. It sits before the cover and isn't counted in the page numbers.
1. Slides 1–11: about 4:25 (slide 05, Planted, not drawn, adds about 0:30).
2. Live demo: about 3:00. Press `D` to return.
3. Slides 12–14: about 0:55.
4. Q&A: about 2:10.

Speaker notes are written to fit each slide's time (140 words a minute); QA checks this.

## Files
| File | Role |
|---|---|
| `index.html` | Every slide. Coordinates and copy come from the Figma generators in `../design/pitch/slides/*.js` |
| `deck.css` | Brand tokens, shared components, per-slide layout. It always holds each slide's FINAL state |
| `deck.js` | Engine: backgrounds, island, page furniture, Sibol, signature motions (`ANIM`), Q menu, timer, keys |
| `deck-data.js` | Every number with its source, plus `DECK.verify()`. Never type a figure into the HTML |
| `assets/` | Vendor libraries, fonts (OFL), Lucide icons (ISC), Sibol SVGs (Butil, the bean: `brand/mascot-sibol/butil/`), logo, the DENR logo (public domain, `brand/partners/`), contour tile, real app screens exported from Figma |
| `scripts/build_mascots.mjs` | Bundles `assets/mascot/sibol_*.svg` into `assets/mascot/mascots.js`, so `deck.js` can inline every Sibol and animate his parts (breathing, blinking, sprout and leaves, arms, and each emotion's props). Run it after changing a mascot SVG |
| `scripts/import_assets.py` | Rebuilds `assets/` from its sources, read-only on them |
| `scripts/check_claims.py` | Claims guard. It fails on: an em dash, "tamper-proof", an absolute offline claim, AI said to decide, or an accuracy figure |
| `tools/qa/qa.mjs` | Browser QA. Edge, `file://`, network blocked |

## Checks
```bash
node --test tests/*.test.mjs          # numbers add up (DECK.verify)
python -I -m pytest tests -q          # claims guard
python -I scripts/check_claims.py     # the deck text passes the guard
cd tools/qa && npm i && cd ../..      # once
node tools/qa/qa.mjs                  # every slide vs Figma, motion settles on the final state, stage tools, notes
node tools/qa/qa.mjs --viewports --export   # + 16:10 and 4:3 letterboxing, exports/png/*.png and exports/SibolTrack-Pitch.pdf
```

What `qa.mjs` checks for each slide:
- no errors or blocked requests;
- nothing outside the 1920 × 1080 frame;
- no text under 20 px on main slides (approved exceptions are marked `data-small`);
- the page numbers are right.

It also writes `tools/qa/out/compare/<id>.png` (Figma on the left, deck on the right) with a pixel difference (currently 0–3%). With motion on, it checks that every slide settles back on its static final state.

## Rebuilding the assets
```bash
# a folder with: npm i reveal.js@5.1.0 lucide-static@0.460.0 @fontsource/poppins@5.1.0
python -I scripts/import_assets.py --deps <that folder>
```

The real app screens and the contour tile are exported from Figma through the figma-console bridge into `../design/pitch/export/` (screens: B3, C2, D1, D2, D7 at 2×; dashboard D2, D3, M2, I2 at 1.5×).

## Still open (marked on the slides, never estimated)
- **AI accuracy (Q&A 02):** "Eval pending" until the Plan 08 eval runs on labelled field photos.
- **Tier times and field speed (slide 10):** "Model · stopwatch pilot pending". Per tree ~25-40 s (capture + walking 4 m + finding the seedling) and ~300-550 trees per officer per field day are a model in `deck-data.js` (`tiers`), until the Plan 09 stopwatch pilot.
- **Photos:** AI concept images, labelled "AI concept image", until the testers' real field photos arrive.
- **Cost (Q&A 05):** model estimates. The AI figure is Haiku 5.5, the pilot plan; the demo uses a larger model.
