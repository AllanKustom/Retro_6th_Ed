# Bringing your own Squad Leader / ASL assets

The engine ships with **no** Avalon Hill / Hasbro / MMP art or data. You load your own copy in the browser.
Files are read locally (File API), kept in memory/IndexedDB, and never uploaded.

## Planned importers
1. **VASSAL module (.vmod)** - a zip containing `buildFile.xml` plus `images/`. We read piece definitions
   (name, front/back image) and board grid settings (hex size, offset) from the XML.
2. **Image folder / zip** - any scanned or exported counter sheets, with a small `map.json` linking
   filenames to unit types. A built-in editor helps you build that mapping.
3. **Board images** - single PNG/JPG per board, with a one-time click-to-align grid calibration.

## Fallback
Every unit and board has a generic built-in rendering (NATO-style boxes, plain hex terrain), so the
game is fully playable with no imported assets.

## Needed from you
A sample of the file you own (a `.vmod` is easiest) so the parser matches the real structure.
Module versions differ, so I'd rather not guess the XML layout.
