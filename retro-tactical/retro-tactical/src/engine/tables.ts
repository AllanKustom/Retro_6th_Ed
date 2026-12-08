/** Data transcribed from Retro 6th ed. (Minden Games) game tables, pp. 34-37. */

export const IFT_COLUMNS = [1, 2, 4, 6, 8, 12, 16, 20, 24, 30, 36] as const;

// rows indexed by DR 2..12; each row has one entry per IFT column
const IFT_RAW: Record<number, string[]> = {
  2:  ['10','KIA','KIA','KIA','KIA','KIA','KIA','KIA','KIA','KIA','KIA'],
  3:  ['6*','10','10','KIA','KIA','KIA','KIA','KIA','KIA','KIA','KIA'],
  4:  ['--','6*','7','10','10','10','KIA','KIA','KIA','KIA','KIA'],
  5:  ['--','--','6*','7','8','9','10','10','KIA','KIA','KIA'],
  6:  ['--','--','--','6*','7','8','9','9','10','KIA','KIA'],
  7:  ['--','--','--','--','6*','7*','8','8','9','10','KIA'],
  8:  ['--','--','--','--','--','--','6*','7','8','9','10'],
  9:  ['--','--','--','--','--','--','--','6*','7','8','9'],
  10: ['--','--','--','--','--','--','--','--','6*','6*','7'],
  11: ['--','--','--','--','--','--','--','--','--','--','6*'],
  12: ['--','--','--','--','--','--','--','--','--','--','--'],
};

export type IftResult =
  | { kind: 'none'; elr: false }
  | { kind: 'kia'; elr: false }
  | { kind: 'morale'; value: number; elr: boolean };

export function parseIftCell(cell: string): IftResult {
  if (cell === '--') return { kind: 'none', elr: false };
  if (cell === 'KIA') return { kind: 'kia', elr: false };
  const elr = cell.endsWith('*');
  return { kind: 'morale', value: parseInt(cell, 10), elr };
}

/** Index of highest column <= factors, or -1 if factors < 1. */
export function iftColumnIndex(factors: number): number {
  let idx = -1;
  for (let i = 0; i < IFT_COLUMNS.length; i++) if (factors >= IFT_COLUMNS[i]) idx = i;
  return idx;
}

export function iftLookup(columnIndex: number, modifiedDr: number): IftResult {
  if (columnIndex < 0) return { kind: 'none', elr: false };
  const dr = Math.min(12, Math.max(2, modifiedDr));
  return parseIftCell(IFT_RAW[dr][columnIndex]);
}

/** Incremental IFT (optional rule, p.38): which column for a given total, needing one die. */
export const INCREMENTAL_NOTE = 'Optional; implemented in a later phase.';

// ---- Close Combat ----
// odds ladder, as [attacker, defender] minimums and the kill range (max DR that kills)
export const CC_ODDS = [
  { label: '1-5+', num: 0, den: 1, killMax: 2 },   // anything worse than 1-4
  { label: '1-4',  num: 1, den: 4, killMax: 3 },
  { label: '1-2',  num: 1, den: 2, killMax: 4 },
  { label: '1-1',  num: 1, den: 1, killMax: 5 },
  { label: '3-2',  num: 3, den: 2, killMax: 6 },
  { label: '2-1',  num: 2, den: 1, killMax: 7 },
  { label: '3-1',  num: 3, den: 1, killMax: 8 },
  { label: '4-1',  num: 4, den: 1, killMax: 9 },
  { label: '6-1+', num: 6, den: 1, killMax: 10 },
] as const;

/** Odds always round down (against the roller): 8 v 7 = 1-1; 7 v 8 = 1-2. */
export function ccOdds(own: number, enemy: number) {
  let best: (typeof CC_ODDS)[number] = CC_ODDS[0];
  for (const o of CC_ODDS) {
    if (o.num === 0) continue;
    if (own * o.den >= enemy * o.num) best = o; // own/enemy >= num/den, integer math
  }
  return best;
}

// ---- Armor Combat ----
export const ARMOR_COLS = 'ABCDEFGHIJK'.split('');
/** value: number = To Kill; 'T' = track-hit only ("--"); 'X' = no roll allowed */
type ArmorCell = number | 'T' | 'X';
const A = (s: string): ArmorCell[] => s.split(' ').map(v => v === '--' ? 'T' : v === 'x' ? 'X' : parseInt(v, 10));
const ARMOR_ROWS: Record<number, ArmorCell[]> = {
  11: A('11 10 9 8 7 6 5 4 3 2 x'),
  10: A('10 9 8 7 7 6 5 4 3 2 x'),
  9:  A('9 8 8 7 6 5 4 4 3 2 x'),
  8:  A('8 7 7 6 6 5 4 3 3 2 x'),
  7:  A('7 7 6 6 5 5 4 3 3 2 x'),
  6:  A('6 6 5 5 5 4 3 3 2 2 x'),
  5:  A('5 5 4 4 4 3 3 2 2 -- x'),
  4:  A('4 4 3 3 3 3 2 2 -- -- x'),
  3:  A('3 3 3 3 2 2 2 -- -- -- x'),
  2:  A('2 2 2 2 2 2 -- -- -- -- x'),
  1:  A('2 2 2 -- -- -- -- -- -- -- x'),
  0:  A('-- -- -- -- -- -- -- -- -- -- x'),
};
export function armorLookup(columnIndex: number, difference: number): ArmorCell {
  if (columnIndex > 10) return 'X';           // K or worse: automatic miss
  const col = Math.max(0, columnIndex);        // A or better: use A
  const row = Math.max(0, Math.min(11, difference));
  return ARMOR_ROWS[row][col];
}
/** Range in hexes -> base column index (C..H). */
export function armorRangeColumn(range: number): number {
  if (range <= 6) return 2;
  if (range <= 12) return 3;
  if (range <= 18) return 4;
  if (range <= 24) return 5;
  if (range <= 30) return 6;
  return 7;
}

// ---- Terrain TEM (fire) ----
export const TEM: Record<string, number> = {
  open: -1, orchard: 0, road: 0, brush: 0, woods: 1, marsh: 0, wall: 2, hedge: 1,
  woodenBuilding: 2, stoneBuilding: 3, shellhole: 1, smoke: 1,
  denseJungle: 2, bamboo: 2,
};
