import { BoardData, hexRange, lineOfSight, colPitch } from '../import/boardMap.js';
import { MapApi, MapHexInfo } from './types.js';

export const hexKeyOf = (h: { boardIdx?: number; name: string }) => `${h.boardIdx ?? 0}:${h.name}`;

/** MapApi over real (possibly joined) boards. Neighbours precomputed; LOS cached. */
export function boardMapApi(b: BoardData): MapApi {
  const hs = new Map(b.hexes.map(h => [hexKeyOf(h), h]));
  const info = new Map<string, MapHexInfo>(b.hexes.map(h => [hexKeyOf(h), { key: hexKeyOf(h), name: h.name, terrain: h.terrainClass, level: h.level }]));
  const cp = colPitch(b), nb = new Map<string, string[]>();
  for (const h of b.hexes) {
    const out: string[] = [];
    for (const g of b.hexes) if (g !== h && Math.abs(g.cx - h.cx) < cp * 1.2 && Math.abs(g.cy - h.cy) < cp && hexRange(b, h, g) === 1) out.push(hexKeyOf(g));
    nb.set(hexKeyOf(h), out);
  }
  const cache = new Map<string, boolean>();
  return {
    hex: k => info.get(k), neighbors: k => nb.get(k) ?? [], keys: () => [...info.keys()],
    range: (a, c) => hexRange(b, hs.get(a)!, hs.get(c)!),
    los: (a, c) => { const key = a < c ? a + '|' + c : c + '|' + a; let v = cache.get(key); if (v === undefined) { v = lineOfSight(b, hs.get(a)!, hs.get(c)!).clear; cache.set(key, v); } return v; },
  };
}
