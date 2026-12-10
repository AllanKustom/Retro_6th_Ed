// Manual check against a real module: node dist/test/vmod.real.mjs /path/to/extracted/buildFile.xml /path/to/images
import fs from 'node:fs';
import { parsePieceSlots, resolveImage, classifyPiece } from '../src/import/vmodParse.js';
const [xmlPath, imgDir] = process.argv.slice(2);
const pieces = parsePieceSlots(fs.readFileSync(xmlPath, 'utf8'));
const files = new Set(fs.readdirSync(imgDir));
let withImg = 0, squads = 0, leaders = 0;
for (const p of pieces) {
  const res = p.images.map(t => resolveImage(t, files)).filter(Boolean);
  if (res.length) withImg++;
  const c = classifyPiece(p.name); if (c.type === 'squad') squads++; if (c.type === 'leader') leaders++;
}
console.log({ pieces: pieces.length, withResolvedImage: withImg, squads, leaders });
const groups = {}; for (const p of pieces) groups[p.group] = (groups[p.group] || 0) + 1;
console.log(Object.entries(groups).sort((a,b)=>b[1]-a[1]).slice(0,12));
for (const p of pieces.filter(p => /^4-6-7/.test(p.name)).slice(0,2)) console.log(p.name, p.group, p.images, p.prototypes.slice(0,6));
