# retro-tactical

A digital implementation of **Retro, 6th ed.** (Minden Games, Gary Graber) - the streamlined WWII
tactical variant for Squad Leader-style games. Bring your own host-game assets.

> Retro is (c) 2025 Minden Games. This repo contains an engine only; get written permission from
> the publisher before distributing rules text, scenarios, or unit tables.

## Status
Phase 1 engine pieces done and tested against the rulebook's worked examples:
IFT (incl. range, Cowering, TEM, leader DRM), Close Combat, Hesitation (infantry and vehicle),
Armor Combat Table with column shifts, ELR (Berserk/Surrender specials).

## Mission setup (works now)
Open `retro-viewer.html` (double-click), load your boards zip, choose one of the 15 Retro scenarios (R-A to R-O),
pick forces/alternates, choose boards (1-3, joined long side to long side), and place counters. Setup zones
from each scenario are enforced (green hexes = legal); tick "ignore zone limits" for house rules.
Includes the secret-bid helper, variable counts ("x?"), point-buy for R-K/R-M/R-O, and save/load of a setup as JSON.
Load your Squad Leader VASSAL module (.vmod, plus any extensions .vmdx) alongside the boards and the real counter
art is matched to each unit by nation + name (e.g. German 4-6-7, 9-1 leader, LMG). Nations or pieces with no counter
in the loaded modules fall back to generic counters.
Your own scenarios: see `docs/CUSTOM_SCENARIOS.md` and `scenarios/TEMPLATE.json`.

`src/scenario/generator.ts` implements the Design-Your-Own rules (leader generation, support-weapon generation,
armor leaders) and `unitValues.ts` the squad point costs.

## Board viewer
    npm install
    npm run serve        # then open http://localhost:8080
Choose your own Squad Leader boards zip (e.g. V5SK-Boards-01-10.zip). Files are read in your browser and
never uploaded. Hover a hex for terrain/TEM; click two hexes for range and a first-pass line-of-sight check.
Board 6 in that download has no terrain (.map) file, so it shows the picture with an approximate grid only.

## Tests
    npm test

## Open questions on the rules (decide or ask the publisher)
- Rounding when halving fire factors (long range, concealment). Currently rounds up.
- Odds ladder has no 1-3 or 2-3 column; code rounds down to the next listed column.

## Known limits
- Rulebook inconsistency: the support-weapon example says 41 German squads get 17 Panzerfausts, but the table rating (3)
  gives 13. The code follows the table.
- Boards cannot be rotated/flipped yet; 'x?' squad counts default to 10 until you set them (from the bid).
- Play-balance options are shown as text, not applied automatically. Paratroop drops, entry from edges, and
  the 2/3-per-board limit in R-G are not enforced (reserve forces are simply not placed).
- Scenario text/data is (c) Minden Games - keep private unless you have permission to publish.
- Line of sight is a pixel-walk approximation (src/import/boardMap.ts), not yet verified against ASL LOS cases.
- Hex terrain comes from each hex's centre; road/stream/wall/hedge edges are not modelled yet.
- The base Squad Leader module only has Germans, Russians, Americans and Rumanians; other nations need their own module/extension.
- Broken-side art is parsed (`broken`) but not used yet; there is no turn/phase play yet.

## Roadmap
Hex map + LOS -> turn/phase state machine -> rout/rally -> support weapons -> vehicles/ordnance
-> asset import UI -> scenarios -> solo AI -> online play.
