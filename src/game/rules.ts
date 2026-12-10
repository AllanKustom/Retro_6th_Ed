import { TerrainClass } from '../import/boardMap.js';
import { Nation, PieceKind, Role } from '../scenario/types.js';
import { Unit } from './types.js';

/** Terrain Table (Retro p.34). Infantry movement costs; 'all' = must end movement here. null = no entry. */
export function moveCost(t: TerrainClass, uphill: boolean): number | 'all' | null {
  let c: number | 'all' | null;
  switch (t) {
    case 'open': case 'orchard': case 'road': case 'shellhole': c = 1; break;
    case 'brush': case 'woods': case 'denseJungle': case 'woodenBuilding': case 'stoneBuilding': case 'gully': c = 2; break;
    case 'marsh': return 'all';
    case 'water': return null;
    default: c = 1;
  }
  return uphill && typeof c === 'number' ? c + 1 : c;
}
/** TEM. Road counts as open ground (its TEM depends on the terrain in the hex). */
export const temOf = (t: TerrainClass): number =>
  ({ open: -1, road: -1, orchard: 0, brush: 0, woods: 1, denseJungle: 2, marsh: 0, woodenBuilding: 2, stoneBuilding: 3, gully: 0, shellhole: 1, water: 0 } as Record<TerrainClass, number>)[t] ?? 0;
export const isOpen = (t: TerrainClass) => t === 'open' || t === 'road';

const MG_STATS: Record<string, { fp: number; range: number; rof: number }> = {
  'LMG': { fp: 2, range: 6, rof: 1 }, 'MMG': { fp: 4, range: 12, rof: 2 }, 'HMG': { fp: 6, range: 16, rof: 3 }, '.50 cal MG': { fp: 6, range: 16, rof: 3 },
};

/** Build engine stats from a piece (label like "4-6-7" = FP-range-morale, "9-1" = morale-leadership). */
export function makeUnit(id: number, role: Role, nation: Nation, kind: PieceKind, label: string, hex: string | null, tag?: string): Unit {
  const u: Unit = { id, role, nation, kind, label, tag, hex, dead: false, broken: false, fp: 0, range: 0, morale: 0, drm: 0, rof: 0, mf: 0, mmc: false, smc: false, mg: false, quality: 'line',
    mfUsed: 0, moved: false, halted: false, fired: false, rofReady: false, advanced: false, hesitated: false, moveEnded: false, brokenDown: false, repairTried: false };
  let m: RegExpExecArray | null;
  if (kind === 'squad' && (m = /^(\d+)-(\d+)-(\d+)$/.exec(label))) { u.fp = +m[1]; u.range = +m[2]; u.morale = +m[3]; u.mmc = true; u.mf = 4; u.quality = u.morale >= 8 ? 'elite' : u.morale <= 6 ? 'green' : 'line'; }
  else if (kind === 'leader' && (m = /^(\d+)-(\d+)$/.exec(label))) { u.morale = +m[1]; u.drm = -+m[2]; u.smc = true; u.mf = 6; }
  else if (kind === 'sw' && MG_STATS[label]) { Object.assign(u, MG_STATS[label], { mg: true }); }
  return u;
}
/** A piece the rules engine actually simulates (vehicles, guns, forts, planes are drawn but inert for now). */
export const isSimulated = (u: Unit) => u.mmc || u.smc || u.kind === 'sw';
export const isPersonnel = (u: Unit) => u.mmc || u.smc;

export const foeOf = (roles: [Role, Role], r: Role): Role => (roles[0] === r ? roles[1] : roles[0]);
/** Stacking (p.10): per side per hex at most 3 MMC, 3 SW and 3 leaders. */
export function stackProblem(existing: Unit[], adding: Unit[]): string | null {
  const all = [...existing, ...adding.filter(a => !existing.includes(a))];
  if (all.filter(u => u.mmc).length > 3) return 'stacking limit: 3 squads per hex';
  if (all.filter(u => u.kind === 'sw').length > 3) return 'stacking limit: 3 support weapons per hex';
  if (all.filter(u => u.smc).length > 3) return 'stacking limit: 3 leaders per hex';
  return null;
}
export const engineNation = (n: Nation): 'USSR' | 'Germany' | 'USA' | 'Britain' | 'France' | 'Italy' | 'Japan' | 'Finland' | 'AxisMinor' | 'AlliedMinor' | 'Other' =>
  n === 'USMC' ? 'USA' : n === 'China' ? 'Other' : n;
