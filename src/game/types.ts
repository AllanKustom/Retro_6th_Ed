import { Nation, PieceKind, Role } from '../scenario/types.js';
import { TerrainClass } from '../import/boardMap.js';

export type Phase = 'rally' | 'move' | 'fire' | 'defensive' | 'cc';
export const PHASES: Phase[] = ['rally', 'move', 'fire', 'defensive', 'cc'];
export const PHASE_NAME: Record<Phase, string> = { rally: 'Rally', move: 'Movement', fire: 'Fire', defensive: 'Defensive Fire', cc: 'Close Combat' };

export interface Unit {
  id: number; role: Role; nation: Nation; kind: PieceKind; label: string; tag?: string;
  hex: string | null; dead: boolean; broken: boolean;
  // stats
  fp: number; range: number; morale: number; drm: number; rof: number; mf: number;
  mmc: boolean; smc: boolean; mg: boolean; quality: 'elite' | 'line' | 'green';
  // per-segment state
  mfUsed: number; moved: boolean; halted: boolean; fired: boolean; rofReady: boolean; advanced: boolean;
  hesitated: boolean; moveEnded: boolean; brokenDown: boolean; repairTried: boolean;
}

export interface MapHexInfo { key: string; name: string; terrain: TerrainClass; level: number; }
/** What the game needs to know about the map. Implemented over real boards (mapApi.ts) or a stub in tests. */
export interface MapApi {
  hex(key: string): MapHexInfo | undefined;
  neighbors(key: string): string[];
  range(a: string, b: string): number;
  los(a: string, b: string): boolean;
  keys(): string[];
}
export interface GameOptions { selfRally: boolean; elr: Record<string, number>; }
export interface Result { ok: boolean; msg: string; }
