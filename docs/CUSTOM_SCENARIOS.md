# Adding your own scenarios (Squad Leader or anything else)

A scenario is a small JSON file (see `scenarios/TEMPLATE.json`). Load it with the same "Load your files" button;
it then appears in the Mission list under its id.

## Force shorthand (the `force` string)
`;`-separated items:
- `4-6-7 x10` squads; `8-3-8[AE] x?` (x? = number chosen at setup); `L 9-1 8-1 8-0` leaders
- `LMG x3`, `MMG`, `HMG`, `.50`, `FT`, `DC`, `ATR`, `BAZ`, `PZSK`, `PIAT`, `PF` support weapons
- `Bunker x2`, `Wire x5`, `Mines 45`, `Plane x3`
- `V:PzKpfw IIIL` vehicles, `G:3.7cm PaK 35/36` guns
- `points 117` for point-buy forces

## Setup zones (`zone`)
Optional. A list of alternatives (OR); each alternative is a list of rules (AND):
`ownHalf`, `enemyHalf`, `letterNot {letters}`, `letterNear {letter,max}`, `letterFar {letter,min}`,
`building {adj}`, `board {which: own|enemy|middle|sideOwn|sideEnemy|0|1|2}`,
`edge {edge: seam|outer|exit|entry, board, max, min}`. No zone = anywhere. Set `"offboard": true` for forces that enter later.

The loader checks the file and tells you exactly what is wrong.
