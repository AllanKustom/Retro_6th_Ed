import fs from 'node:fs'; import zlib from 'node:zlib';
import { readJavaSerialized } from '../src/import/javaSer.js';
const raw = zlib.gunzipSync(fs.readFileSync(process.argv[2]));
const root = readJavaSerialized(new Uint8Array(raw)); const f = root.fields;
const show = (o, d = 0, seen = new Set()) => {
  if (o === null || typeof o !== 'object') return o;
  if (o instanceof Uint8Array) return `u8[${o.length}]`;
  if (seen.has(o)) return '<cycle>'; seen.add(o);
  if (Array.isArray(o)) return d > 2 ? `arr${o.length}` : o.slice(0, 4).map(x => show(x, d + 1, seen));
  if (d > 3) return o.__class;
  const r = { __class: o.__class }; for (const [k, v] of Object.entries(o.fields)) r[k] = show(v, d + 1, seen); return r;
};
console.log(JSON.stringify(show(f.hexGrid[3][2]), null, 1).slice(0, 1800));
console.log('terrainList[0..3]', JSON.stringify(show(f.terrainList.slice(0, 3))).slice(0, 1200));
const names = f.terrainList.filter(Boolean).map(t => t.fields.name); console.log(names.length, names.slice(0, 60).join(' | '));
