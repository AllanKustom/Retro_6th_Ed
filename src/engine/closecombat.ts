import { Rng, DiceRoll } from './dice.js';
import { ccOdds } from './tables.js';

export interface CcSide { factors: number; leaderDrm?: number; }
export interface CcSideResult { odds: string; killMax: number; dice: DiceRoll; modifiedDr: number; kills: boolean; }

/** Both sides roll simultaneously; either, both, or neither may be eliminated. TEM does not apply. */
export function resolveCloseCombat(attacker: CcSide, defender: CcSide, rng: Rng) {
  const roll = (own: CcSide, enemy: CcSide): CcSideResult => {
    const o = ccOdds(own.factors, enemy.factors);
    const dice = rng.dr();
    const modifiedDr = dice.total + (own.leaderDrm ?? 0);
    return { odds: o.label, killMax: o.killMax, dice, modifiedDr, kills: modifiedDr <= o.killMax };
  };
  const a = roll(attacker, defender);
  const d = roll(defender, attacker);
  return { attacker: a, defender: d, defenderEliminated: a.kills, attackerEliminated: d.kills };
}
