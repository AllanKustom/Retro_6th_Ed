export type Nation = 'Germany'|'USSR'|'USA'|'USMC'|'Britain'|'France'|'Italy'|'Japan'|'Finland'|'AxisMinor'|'AlliedMinor'|'China';
export type Role = 'attacker'|'defender'|'axis'|'allies';

/** One thing to put on the map. */
export type PieceKind = 'squad'|'leader'|'sw'|'fort'|'vehicle'|'gun'|'plane'|'mines';
export interface PieceSpec { kind: PieceKind; label: string; qty: number | null; /* null = decided by bid/player */ tag?: string; }
export interface Force { pieces: PieceSpec[]; points?: number; }

/** Setup-zone rules. A zone is an OR of alternatives, each an AND of rules. Row letters = board columns A..GG. */
export type ZoneRule =
  | { k: 'ownHalf' } | { k: 'enemyHalf' }              // single board: the half (A-P / R-GG) this side owns / the other side owns
  | { k: 'letterNot'; letters: string[] }             // not in these letter-rows
  | { k: 'letterNear'; letter: string; max: number }  // within max hexes of a letter-row
  | { k: 'letterFar'; letter: string; min: number }   // at least min hexes from a letter-row
  | { k: 'building'; adj?: boolean }                  // in a building hex (or adjacent to one if adj)
  | { k: 'board'; which: 'own' | 'enemy' | 'middle' | 'sideOwn' | 'sideEnemy' | number }
  | { k: 'edge'; edge: 'seam' | 'outer' | 'exit' | 'entry'; board?: 'own' | 'enemy' | number; max?: number; min?: number };
export type Zone = ZoneRule[][];

export interface SideOption { nation: Nation; label?: string; force: string; elr: number; san: number; zone?: Zone; offboard?: boolean; setup: string; }
export interface Scenario {
  id: string; name: string;
  roles: [Role, Role];
  boards: { count: number; text: string; defaultBoard?: number };
  length: { turns?: number; text: string };
  order: string;                                       // who sets up / moves first
  victory: string;
  bid?: { plays: Role; winner: 'low' | 'high'; what: string };
  options: Record<string, SideOption[]>;               // role -> [default, ...alternates]
  balance: string[]; variations?: string[]; weather?: string;
}
