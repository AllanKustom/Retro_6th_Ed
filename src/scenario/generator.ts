import { Nation } from './types.js';
import { Rng } from '../engine/dice.js';

/** Leader Generation Table (p.37): sequence before "repeat", plus Leader Generation Rating. */
export const LEADER_TABLE: Record<string, { seq: string[]; lgr: number }> = {
  USSR: { seq: ['8-0','8-1','7-0','8-0','9-1','8-1'], lgr: 8 },
  Germany: { seq: ['8-0','8-1','9-1','8-0','7-0','9-2','8-1'], lgr: 4 },
  USA: { seq: ['7-0','8-1','8-0','9-1','8-0','8-1','9-2'], lgr: 5.5 },
  USMC: { seq: ['7-0','8-1','8-0','9-1','8-0','8-1','9-2'], lgr: 4.5 },
  Britain: { seq: ['8-1','8-0','8-0','9-1','9-1','9-2'], lgr: 5 },
  France: { seq: ['8-0','9-1','7-0','8-1','8-0','9-2'], lgr: 6 },
  Italy: { seq: ['7-0','8-0','9-1','7-0','8-1','8-0'], lgr: 8 },
  Japan: { seq: ['9-0','10-1','8-0','9-1','9-0','10-0'], lgr: 5 },
  Finland: { seq: ['8-0','9-0','9-1','8-0','8-0','10-0','9-0'], lgr: 8 },
  AxisMinor: { seq: ['8-0','7-0','8-1','8-0','7-0','9-1'], lgr: 6 },
  AlliedMinor: { seq: ['8-0','7-0','8-1','8-0','7-0','9-1'], lgr: 7 },
  China: { seq: ['7-0','8-0','7-0','8-1','8-0','9-1'], lgr: 8 },
};

export interface ArmyMix { squads: number; lowQualityShare?: number; eliteShare?: number; }
/** Number of leaders: squads / (LGR adjusted for quality), fractions dropped. Two half-squads = one squad (caller converts). */
export function leaderCount(n: Nation, a: ArmyMix): number {
  let lgr = LEADER_TABLE[n].lgr;
  if ((a.lowQualityShare ?? 0) > 2 / 3) lgr += 2; else if ((a.lowQualityShare ?? 0) > 1 / 3) lgr += 1;
  if ((a.eliteShare ?? 0) > 1 / 2) lgr -= 1;
  return Math.floor(a.squads / lgr);
}
export function generateLeaders(n: Nation, a: ArmyMix): string[] {
  const { seq } = LEADER_TABLE[n]; const out: string[] = [];
  for (let i = 0; i < leaderCount(n, a); i++) out.push(seq[i % seq.length]);
  return out;
}

/** Support Weapon Generation Table (p.37): squads per one weapon. null = not available. */
const sw = (lmg: number|null, mmg: number|null, hmg: number|null, cal50: number|null, atr: number|null, baz: number|null, pzft: number|null, ft: number|null, dc: number|null, mtr: number|null) => ({ lmg, mmg, hmg, cal50, atr, bazPzsk: baz, pzft, ft, dc, mtr });
export const SW_TABLE: Record<string, ReturnType<typeof sw>> = {
  USSR: sw(8,13,19,24,10,null,null,6,4,8), Germany: sw(5,9,13,null,6,7,3,4,2,9), USA: sw(null,7,11,14,null,7,null,8,4,7),
  Britain: sw(5,14,11,null,5,null,null,null,2,5), France: sw(8,10,13,null,null,null,null,null,4,12),
  Italy: sw(5,12,19,null,15,null,null,null,null,9), Japan: sw(5,12,17,23,null,null,null,9,2,5),
  Finland: sw(5,9,13,null,6,7,null,4,2,9), minors: sw(9,11,17,null,null,null,null,null,null,null),
};
export function generateSupportWeapons(country: string, squads: number, assaultEngineers = 0): Record<string, number> {
  const row = SW_TABLE[country] ?? SW_TABLE.minors; const out: Record<string, number> = {};
  for (const [k, rating] of Object.entries(row)) {
    if (rating === null) continue;
    const base = (k === 'ft' || k === 'dc') ? assaultEngineers : squads;   // FT/DC only come with assault engineers
    const n = Math.floor(base / rating); if (n > 0) out[k] = n;
  }
  return out;
}

/** Armor Leader Generation (p.37): one DR per three AFV. Modifiers cumulative. */
export function armorLeaderFor(dr: number, country: Nation | 'other', year: number): string | null {
  let mod = country === 'Germany' || country === 'Britain' ? 0 : (country === 'France' || country === 'AlliedMinor') ? 2 : 1;
  if (year >= 1944) mod -= 1;
  const v = dr + mod;
  return v <= 2 ? '10-2' : v === 3 ? '9-2' : v === 4 ? '9-1' : v === 5 ? '8-1' : null;
}
export function generateArmorLeaders(country: Nation | 'other', afv: number, year: number, rng: Rng): string[] {
  const out: string[] = [];
  for (let i = 0; i < Math.floor(afv / 3); i++) { const l = armorLeaderFor(rng.dr().total, country, year); if (l) out.push(l); }
  return out;
}
