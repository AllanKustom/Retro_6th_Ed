import { Rng, DiceRoll } from './dice.js';
import { iftColumnIndex, iftLookup, IFT_COLUMNS, IftResult } from './tables.js';

export type RangeBand = 'adjacent' | 'normal' | 'long';

export interface FireInput {
  factors: number;           // total unmodified firepower
  range: RangeBand;
  leaderDrm?: number;        // negative number if a leader directs (e.g. -1); omit/0 if none
  directed?: boolean;        // true if a leader directs the attack (prevents Cowering)
  tem?: number;              // terrain effect modifier of target hex (added to DR)
  concealed?: boolean;       // target hex has a Concealment counter: firepower halved
  immuneToCowering?: boolean;// berserk, British Elite/1st Line, Finnish
}

export interface FireOutcome {
  dice: DiceRoll;
  effectiveFactors: number;
  column: number | null;     // IFT column used, null = below column 1
  cowered: boolean;
  modifiedDr: number;
  result: IftResult;
}

/** Halving rounds UP (ASL convention). Retro text is silent: verify with the rulebook/designer. */
export function effectiveFactors(f: number, range: RangeBand, concealed = false): number {
  let v = f;
  if (range === 'adjacent') v *= 2;
  if (range === 'long') v = Math.ceil(v / 2);
  if (concealed) v = Math.ceil(v / 2);
  return v;
}

export function resolveFire(input: FireInput, rng: Rng): FireOutcome {
  const eff = effectiveFactors(input.factors, input.range, input.concealed);
  let colIdx = iftColumnIndex(eff);
  const dice = rng.dr();
  // Cowering: natural doubles on an attack NOT directed by a leader -> next lower column
  const cowered = !input.directed && !input.immuneToCowering && dice.doubles && colIdx >= 0;
  if (cowered) colIdx -= 1;
  const modifiedDr = dice.total + (input.leaderDrm ?? 0) + (input.tem ?? 0);
  return {
    dice, effectiveFactors: eff,
    column: colIdx >= 0 ? IFT_COLUMNS[colIdx] : null,
    cowered, modifiedDr,
    result: iftLookup(colIdx, modifiedDr),
  };
}

export type UnitId = string | number;
export interface Defender { id: UnitId; morale: number; broken: boolean; }
export interface Casualties { eliminated: UnitId[]; broken: UnitId[]; unaffected: UnitId[]; }

/** Apply an IFT result to every unit in the target hex. */
export function applyIftResult(result: IftResult, units: Defender[]): Casualties {
  const out: Casualties = { eliminated: [], broken: [], unaffected: [] };
  for (const u of units) {
    if (result.kind === 'kia') out.eliminated.push(u.id);
    else if (result.kind === 'morale' && u.morale <= result.value) {
      (u.broken ? out.eliminated : out.broken).push(u.id);
    } else out.unaffected.push(u.id);
  }
  return out;
}
