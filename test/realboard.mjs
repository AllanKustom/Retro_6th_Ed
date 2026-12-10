// node dist/test/realboard.mjs /path/to/bd01.map  -- check parser, terrain mix, range, LOS on real data
import fs from 'node:fs';
import { parseBoardMap, hexRange, lineOfSight } from '../src/import/boardMap.js';
const b = await parseBoardMap('bd', new Uint8Array(fs.readFileSync(process.argv[2])));
const mix = {}; for (const h of b.hexes) mix[h.terrainClass] = (mix[h.terrainClass] || 0) + 1;
const elev = new Set(); for (let x = 0; x < b.widthPx; x += 7) for (let y = 0; y < b.heightPx; y += 7) elev.add((b.elevationGrid[x][y] << 24) >> 24);
console.log(b.hexes.length, 'hexes', mix, 'elevations seen:', [...elev].sort((a, c) => a - c));
const by = n => b.hexes.find(h => h.name === n);
for (const [a, c] of [['D2', 'G2'], ['D2', 'D8'], ['B3', 'P7']]) { const A = by(a), C = by(c); if (A && C) console.log(a, '->', c, 'range', hexRange(b, A, C), JSON.stringify(lineOfSight(b, A, C))); }
