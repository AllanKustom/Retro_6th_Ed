export interface HesitationContext {
  leaderDrm?: number;            // best leader present, negative
  enemyMgInNormalRange: boolean;
  closerThanHalfRange: boolean;  // non-broken enemy squad/MG closer than half normal range
  anyGreenOrConscript: boolean;
  allEliteOrSS: boolean;
}
export function hesitationDrm(c: HesitationContext): number {
  return (c.leaderDrm ?? 0)
    + (c.enemyMgInNormalRange ? 1 : 0)
    + (c.closerThanHalfRange ? 1 : 0)
    + (c.anyGreenOrConscript ? 1 : 0)
    - (c.allEliteOrSS ? 1 : 0);
}
/** One die. Modified 5 or less = Pass; 6 or more = Halt. */
export function hesitationHalts(die: number, c: HesitationContext): boolean {
  return die + hesitationDrm(c) >= 6;
}

/** Vehicle hesitation: roll two dice; halt if total < VHV. */
export function vehicleHesitationValue(gunFactor: number, armor: number, armorLeaderDrm = 0): number {
  return Math.min(9, gunFactor - armor + armorLeaderDrm);
}
export function vehicleHalts(dr: number, vhv: number, opts: { fleeing?: boolean; sameGunLastTurn?: boolean } = {}): boolean {
  const mod = (opts.fleeing ? 3 : 0) + (opts.sameGunLastTurn ? 3 : 0);
  return dr + mod < vhv;
}
