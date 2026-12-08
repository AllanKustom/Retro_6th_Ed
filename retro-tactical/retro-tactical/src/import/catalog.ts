import { ParsedPiece } from './vmodParse.js';
import { Nation, PieceKind } from '../scenario/types.js';

/** Counters from one or more loaded modules/extensions, matched to engine pieces by group + name. */
export interface Catalog { counters: ParsedPiece[]; }

const NATION_WORDS: Record<Nation, string[]> = {
  Germany: ['german'], USSR: ['russian'], USA: ['american'], USMC: ['marine', 'american'], Britain: ['british'], France: ['french'],
  Italy: ['italian'], Japan: ['japan'], Finland: ['finn'], AxisMinor: ['rumanian', 'romanian', 'hungarian', 'bulgarian', 'axis minor'],
  AlliedMinor: ['polish', 'norweg', 'allied minor', 'greek', 'yugoslav'], China: ['chinese'],
};
const SW_NAMES: Record<string, string[]> = {
  'LMG': ['LMG'], 'MMG': ['MMG'], 'HMG': ['HMG'], '.50 cal MG': ['HMG (.50)', '.50', 'HMG'], 'Flamethrower': ['FT'], 'Demo Charge': ['DC'],
  'Anti-Tank Rifle': ['ATR'], 'Bazooka': ['Baz'], 'Panzerschreck': ['Pzsch', 'Pschreck', 'Pzschreck', 'PSK'], 'Panzerfaust': ['Pf'], 'PIAT': ['PIAT'],
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const inNation = (p: ParsedPiece, n: Nation) => NATION_WORDS[n].some(w => p.group.toLowerCase().includes(w));
const hasArt = (p: ParsedPiece) => !!(p.front ?? p.images[0]);

export function matchCounter(cat: Catalog, nation: Nation, kind: PieceKind, label: string): ParsedPiece | null {
  const C = cat.counters.filter(hasArt);
  const pick = (a: ParsedPiece[]) => a.find(p => !/\bss\b|\(black\)/i.test(p.group)) ?? a[0] ?? null;   // prefer regular army over SS variants
  switch (kind) {
    case 'squad': return pick(C.filter(p => inNation(p, nation) && /MMC/i.test(p.group) && new RegExp(`^${label}(\\s|$)`).test(p.name.trim())));
    case 'leader': return pick(C.filter(p => inNation(p, nation) && /SMC/i.test(p.group) && p.name.trim() === label));
    case 'sw': { const names = SW_NAMES[label] ?? [label];
      for (const nm of names) { const hit = pick(C.filter(p => inNation(p, nation) && /SW/i.test(p.group) && norm(p.name).startsWith(norm(nm)))); if (hit) return hit; } return null; }
    case 'fort': return pick(C.filter(p => /Fortif/i.test(p.group) && norm(p.name).startsWith(norm(label))));
    case 'vehicle': case 'gun': { const l = norm(label); return pick(C.filter(p => inNation(p, nation) && /Vehicle|Gun/i.test(p.group) && (norm(p.name).includes(l) || l.includes(norm(p.name))))); }
    default: return null;
  }
}
export const frontImage = (p: ParsedPiece) => p.front ?? p.images[0];
