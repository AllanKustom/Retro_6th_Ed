import { Nation } from './types.js';
/** Squad point costs, Retro Unit Values Tables (pp. 39-41). Half-squads cost half, rounded up. Assault engineers cost double. */
export const SQUAD_COST: Record<Nation, Record<string, number>> = {
  Germany:   { '8-3-8': 16, '6-5-8': 15, '4-6-8': 13, '5-4-8': 13, '4-6-7': 10, '4-4-7': 7, '4-3-6': 5, '2-2-8': 8 },
  Italy:     { '4-4-7': 10, '3-4-7': 6, '3-4-6': 5, '3-3-6': 3, '2-2-7': 6 },
  Finland:   { '8-3-8': 17, '6-4-8': 15, '5-3-8': 13, '2-2-8': 8 },
  AxisMinor: { '4-4-7': 8, '3-4-7': 6, '3-3-6': 3, '2-2-7': 6 },
  Japan:     { '4-4-8': 16, '4-4-7': 13, '3-4-7': 10, '3-3-6': 6, '2-2-8': 10 },
  USSR:      { '6-2-8': 12, '4-5-8': 11, '4-4-7': 7, '5-2-7': 7, '4-2-6': 4, '2-2-8': 6 },
  Britain:   { '6-4-8': 14, '4-5-8': 13, '4-5-7': 10, '4-4-7': 7, '4-3-6': 5, '2-2-8': 8 },
  USA:       { '7-4-7': 14, '6-6-7': 14, '6-6-6': 11, '5-4-6': 7, '5-3-6': 6, '4-4-7': 7, '3-3-6': 4, '2-2-8': 8 },
  USMC:      { '7-6-8': 17, '6-6-8': 16, '5-5-8': 13, '4-5-8': 12, '2-2-8': 8 },
  France:    { '4-5-8': 12, '4-5-7': 8, '4-3-7': 6, '2-2-8': 7 },
  AlliedMinor: { '4-5-8': 12, '4-5-7': 8, '4-3-7': 6, '2-2-8': 7 },
  China:     { '5-3-7': 9, '4-4-7': 8, '3-3-7': 5, '3-3-6': 3, '2-2-7': 6 },
};
export const squadCost = (n: Nation, spec: string, opts: { half?: boolean; assaultEngineer?: boolean } = {}) => {
  let c = SQUAD_COST[n][spec]; if (c === undefined) throw new Error(`No cost for ${spec} (${n})`);
  if (opts.assaultEngineer) c *= 2; if (opts.half) c = Math.ceil(c / 2); return c;
};
