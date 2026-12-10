import { readJavaSerialized, JObject } from './javaSer.js';
import { gunzip } from './zip.js';

export type TerrainClass =
  | 'open' | 'brush' | 'woods' | 'denseJungle' | 'orchard' | 'woodenBuilding' | 'stoneBuilding'
  | 'marsh' | 'water' | 'road' | 'gully' | 'shellhole';

export interface BoardHex {
  name: string; col: number; row: number; cx: number; cy: number;
  terrainName: string; terrainClass: TerrainClass; level: number;  // level = ground elevation in levels
  boardIdx?: number; boardId?: string;  // set when several boards are joined
}
export interface BoardData {
  rowPitch?: number;     // px per hex row (64.5 on standard boards); needed once boards are stacked
  hasTerrain: boolean;   // false when the board file has no .map (picture + grid only)
  id: string; widthPx: number; heightPx: number; hexes: BoardHex[];
  /** per-pixel LOS data, indexed [x][y] */
  terrainGrid: Uint8Array[]; elevationGrid: Uint8Array[];
  terrainTypes: { name: string; obstacle: boolean; hindrance: boolean; height: number }[];
}

export function classifyTerrain(name: string): TerrainClass {
  if (/Rooftop/i.test(name)) return 'open';
  if (/Wooden|Crag/i.test(name)) return 'woodenBuilding';
  if (/Stone|Pillbox/i.test(name)) return 'stoneBuilding';
  if (/Dense Jungle|Bamboo/i.test(name)) return 'denseJungle';
  if (/Woods|Forest|Jungle/i.test(name)) return 'woods';
  if (/Orchard|Palm|Scrub|Hammada|Paddy|Paddies/i.test(name)) return 'orchard';
  if (/Brush|Grain|Cactus|Vineyard/i.test(name)) return 'brush';
  if (/Marsh|Mudflat/i.test(name)) return 'marsh';
  if (/Water|River|Canal|Lake/i.test(name)) return 'water';
  if (/Road|Path|Runway/i.test(name)) return 'road';
  if (/Gully|Stream|Ditch|Wadi/i.test(name)) return 'gully';
  if (/Shell Hole/i.test(name)) return 'shellhole';
  return 'open';
}

const f = (o: unknown) => (o as JObject).fields;
const signed = (v: number) => (v << 24) >> 24;

/** Parse a VASL/CASL ".map" file (gzip of a Java-serialized CASL.Map.GameMap). */
export async function parseBoardMap(id: string, gz: Uint8Array): Promise<BoardData> {
  const root = readJavaSerialized(await gunzip(gz)) as JObject;
  const r = root.fields as Record<string, any>;
  const terrainTypes = (r.terrainList as (JObject | null)[]).map(t => t
    ? { name: f(t).name as string, obstacle: !!f(t).LOSObstacle, hindrance: !!f(t).LOSHindrance, height: f(t).height as number }
    : { name: '', obstacle: false, hindrance: false, height: 0 });
  const hexes: BoardHex[] = [];
  for (const col of r.hexGrid as (JObject | null)[][]) for (const h of col) {
    if (!h) continue;
    const loc = f(f(h).centerLocation), t = f(loc.terrain), c = f(f(h).center);
    hexes.push({ name: loc.name as string, col: f(h).columnNumber as number, row: f(h).rowNumber as number,
      cx: c.x as number, cy: c.y as number, terrainName: t.name as string,
      terrainClass: classifyTerrain(t.name as string), level: f(h).baseHeight as number });
  }
  return { rowPitch: r.gridHeight / ROWS, hasTerrain: true, id, widthPx: r.gridWidth, heightPx: r.gridHeight, hexes,
    terrainGrid: r.terrainGrid as Uint8Array[], elevationGrid: r.elevationGrid as Uint8Array[], terrainTypes };
}

// ---------- geometry ----------
const COLS = 32, ROWS = 10; // standard geomorphic board
export const colPitch = (b: BoardData) => b.widthPx / COLS;
export const halfRow = (b: BoardData) => (b.rowPitch ?? b.heightPx / ROWS) / 2;

/** Hex distance computed from pixel centres (flat-top, odd columns offset half a hex). */
export function hexRange(b: BoardData, a: BoardHex, c: BoardHex): number {
  const dq = Math.abs(Math.round((a.cx - c.cx) / colPitch(b)));
  const dv = Math.abs(Math.round((a.cy - c.cy) / halfRow(b)));
  return dq + Math.max(0, (dv - dq) / 2);
}
export function hexAt(b: BoardData, x: number, y: number): BoardHex | null {
  let best: BoardHex | null = null, bd = Infinity;
  for (const h of b.hexes) { const d = (h.cx - x) ** 2 + (h.cy - y) ** 2; if (d < bd) { bd = d; best = h; } }
  return best;
}

// ---------- line of sight (v0 approximation) ----------
export interface LosResult { unknown?: boolean; clear: boolean; blockedAt?: { x: number; y: number; terrain: string }; hindrances: number; }

/**
 * Walk the line between hex centres. A sample blocks if (ground elevation + obstacle height) is above the
 * straight line between the two units' levels. Samples inside the firing or target hex are ignored.
 * Counts hindrance terrain (orchards, etc.) crossed. This is an approximation of VASL's LOS, not a
 * rules-exact implementation; it will be refined against known ASL LOS cases.
 */
export function lineOfSight(b: BoardData, from: BoardHex, to: BoardHex): LosResult {
  if (!b.hasTerrain) return { unknown: true, clear: true, hindrances: 0 };
  const dx = to.cx - from.cx, dy = to.cy - from.cy;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  let hindrances = 0, lastHind = false;
  for (let i = 1; i < steps; i++) {
    const t = i / steps, x = Math.round(from.cx + dx * t), y = Math.round(from.cy + dy * t);
    if (x < 0 || y < 0 || x >= b.widthPx || y >= b.heightPx) continue;
    const here = hexAt(b, x, y);
    if (here === from || here === to) continue;
    const tt = b.terrainTypes[b.terrainGrid[x][y]];
    const elev = signed(b.elevationGrid[x][y]);
    const top = elev + (tt?.obstacle ? tt.height : 0);
    const lineH = from.level + t * (to.level - from.level);
    if (top > lineH) return { clear: false, blockedAt: { x, y, terrain: tt?.name ?? '?' }, hindrances };
    const hind = !!tt?.hindrance; if (hind && !lastHind) hindrances++; lastHind = hind;
  }
  return { clear: true, hindrances };
}

// ---------- boards without terrain data ----------
export const colName = (c: number) => (c < 26 ? String.fromCharCode(65 + c) : String.fromCharCode(65 + c - 26).repeat(2));

/** Standard geomorphic-board grid (columns A..GG, 10 rows) for a picture with no .map file. Terrain unknown. */
export function syntheticBoard(id: string, widthPx: number, heightPx: number): BoardData {
  const cp = widthPx / COLS, rh = heightPx / ROWS, hexes: BoardHex[] = [];
  for (let c = 0; c <= COLS; c++) for (let r = c % 2 ? 0 : 1; r <= ROWS; r++) {
    const cy = c % 2 ? r * rh : (r - 1) * rh + rh / 2;
    hexes.push({ name: colName(c) + r, col: c, row: c % 2 ? r : r - 1, cx: Math.round(c * cp), cy: Math.round(cy),
      terrainName: 'unknown (no terrain data)', terrainClass: 'open', level: 0 });
  }
  return { rowPitch: rh, hasTerrain: false, id, widthPx, heightPx, hexes, terrainGrid: [], elevationGrid: [], terrainTypes: [] };
}
