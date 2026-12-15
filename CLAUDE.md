# Retro Tactical - project notes

Digital version of Retro 6th ed. (Minden Games), an infantry-first WWII tactical variant of Squad Leader.
Browser app, TypeScript, no framework. Private repo: the scenario data and rulebook are Minden's, keep it private.

## Commands
npm install
npm test            # compiles and runs all tests (51 pass)
npm run bundle      # builds the standalone retro-viewer.html (not committed)
npm run serve       # local server on :8080

## Rules
The Retro rulebook is in the repo root: Retro_6th_ed_Rules.pdf. Read the sections you need directly
(use the page numbers from its contents) and cite the page when implementing or interpreting a rule.
If the PDF is hard to read, extract text first: pdftotext -layout Retro_6th_ed_Rules.pdf docs/rules.txt

## Layout
src/engine    dice, IFT/close-combat/armor tables, fire, hesitation, ELR
src/scenario  15 scenarios (R-A..R-O), force parser, setup zones, DYO generator, validation
src/import    VASSAL board/.map reader (Java serialization), zip reader, module/counter catalog
src/game      game state machine: rally, move, fire, defensive fire, close combat, rout
src/web       the UI (main.ts)
test          node:test suites; test/*.real.mjs are manual checks against the user's own files

## User's own files (NOT in the repo, never commit them)
Squad Leader module VSQL-4_3_8.vmod (Germans/Russians/Americans only) and boards zip
V5SK-Boards-01-10.zip (board 6 has no .map terrain file). The app loads these in the browser.

## Decisions and assumptions to respect
- Rally succeeds on modified DR <= morale (book text says "<", its examples need "<=").
- Quality inferred from morale (8+ elite, 6- green). Broken morale = front morale.
- Road counts as open ground. Halving fire rounds up.
- Rulebook oddity: 41 German squads -> book says 17 Panzerfausts, its table gives 13; code follows the table.

## Not implemented yet
Vehicles, guns/ordnance, FT/DC/bazooka etc., heroes, berserk, smoke, snipers, wire/mines/bunkers,
ELR quality reduction, victory scoring, paratroop/off-board entry, board rotation, solo AI.

## Next
1) Vehicles + armor combat  2) solo AI opponent  3) victory-condition scoring
