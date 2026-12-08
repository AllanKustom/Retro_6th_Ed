// node dist/test/catalog.real.mjs /path/to/extracted/buildFile.xml /path/to/images  -- coverage of every Retro force
import fs from 'node:fs';
import { parsePieceSlots } from '../src/import/vmodParse.js';
import { matchCounter } from '../src/import/catalog.js';
import { parseForce } from '../src/scenario/force.js';
import { SCENARIOS } from '../src/scenario/scenarios.js';
const files = new Set(fs.readdirSync(process.argv[3]));
const cat = { counters: parsePieceSlots(fs.readFileSync(process.argv[2], 'utf8'), files) };
const withFront = cat.counters.filter(c => c.front).length, withBroken = cat.counters.filter(c => c.broken).length;
console.log({ counters: cat.counters.length, withFront, withBroken });
const seen = new Map();
for (const s of SCENARIOS) for (const opts of Object.values(s.options)) for (const o of opts) for (const p of parseForce(o.force).pieces) {
  const k = `${o.nation}|${p.kind}|${p.label}`; if (seen.has(k)) continue; seen.set(k, matchCounter(cat, o.nation, p.kind, p.label));
}
const byNation = {};
for (const [k, v] of seen) { const [n] = k.split('|'); (byNation[n] ??= { hit: 0, miss: 0, missing: [] })[v ? 'hit' : 'miss']++; if (!v) byNation[n].missing.push(k.split('|').slice(1).join(':')); }
for (const [n, r] of Object.entries(byNation)) console.log(n.padEnd(12), `${r.hit} matched, ${r.miss} not`, r.missing.length && r.hit ? '  missing: ' + r.missing.slice(0, 8).join(', ') : '');
for (const k of ['Germany|squad|4-6-7', 'Germany|leader|9-1', 'Germany|sw|LMG', 'USSR|squad|4-4-7', 'USA|squad|6-6-6', 'Germany|sw|Panzerfaust']) { const m = seen.get(k); console.log(k, '->', m ? `${m.name.trim()} [${m.front}] broken=${m.broken}` : 'none'); }
