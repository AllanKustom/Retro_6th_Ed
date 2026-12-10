/** Seedable RNG (mulberry32) so games and tests are reproducible. */
export class Rng {
  constructor(private state: number) {}
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** one die, 1-6 */
  d6(): number { return 1 + Math.floor(this.next() * 6); }
  /** two dice; "doubles" matters for Cowering, white/colored for ROF */
  dr(): DiceRoll {
    const white = this.d6(), colored = this.d6();
    return { white, colored, total: white + colored, doubles: white === colored };
  }
}
export interface DiceRoll { white: number; colored: number; total: number; doubles: boolean; }
