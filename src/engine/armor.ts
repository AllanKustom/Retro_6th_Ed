import { Rng, DiceRoll } from './dice.js';
import { armorLookup, armorRangeColumn } from './tables.js';

export interface ArmorShot {
  gunFactor: number;
  targetArmor: number;            // front or side/rear AF as appropriate
  range: number;                  // hexes
  targetLarge?: boolean;
  targetSmall?: boolean;
  sideOrRear?: boolean;
  targetIsInfantry?: boolean;
  targetTem?: number;             // negative => shift left, positive => shift right
  armorLeaderDrm?: number;        // negative, also shifts one column left per rules examples
  firerIsGBA?: boolean;           // German / British / American; others shift right 1
}
export interface ArmorOutcome {
  finalColumn: number; difference: number; toKill: number | 'T' | 'X';
  dice?: DiceRoll; killed: boolean; trackHit: boolean; outOfAmmo: boolean;
}

export function armorColumn(s: ArmorShot): number {
  let col = armorRangeColumn(s.range);
  if (s.targetLarge) col -= 1;
  if (s.sideOrRear) col -= 1;
  if (s.targetSmall) col += 1;
  if (s.targetIsInfantry) col += 2;
  col += s.targetTem ?? 0;
  if (s.armorLeaderDrm) col += s.armorLeaderDrm;   // -1 leader => one Left
  if (!s.firerIsGBA) col += 1;
  return col;
}

export function resolveArmor(s: ArmorShot, rng: Rng): ArmorOutcome {
  const col = armorColumn(s);
  const difference = s.gunFactor - s.targetArmor;
  const toKill = armorLookup(col, difference);
  if (toKill === 'X') return { finalColumn: col, difference, toKill, killed: false, trackHit: false, outOfAmmo: false };
  const dice = rng.dr();
  const total = dice.total + (s.armorLeaderDrm ?? 0);
  if (dice.total === 12) return { finalColumn: col, difference, toKill, dice, killed: false, trackHit: false, outOfAmmo: true };
  const killed = toKill !== 'T' && total <= toKill;
  const trackHit = !killed && dice.total === 2;
  return { finalColumn: col, difference, toKill, dice, killed, trackHit, outOfAmmo: false };
}
