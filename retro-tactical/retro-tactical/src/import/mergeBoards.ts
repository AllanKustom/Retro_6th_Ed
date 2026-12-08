import { BoardData, BoardHex } from './boardMap.js';

/**
 * Join boards long-side to long-side (stacked top to bottom in the landscape layout).
 * Terrain/elevation grids are concatenated so line of sight works across the seams.
 * Hex names stay per-board ("D2") and each hex gets boardIdx/boardId. No rotation or flipping yet.
 */
export function mergeBoards(boards: BoardData[]): BoardData {
  if (boards.length === 1) return { ...boards[0], hexes: boards[0].hexes.map(h => ({ ...h, boardIdx: 0, boardId: boards[0].id })) };
  const W = boards[0].widthPx, H = boards[0].heightPx;
  const types: BoardData['terrainTypes'] = [{ name: 'Open Ground', obstacle: false, hindrance: false, height: 0 }];
  const keyOf = (t: BoardData['terrainTypes'][number]) => `${t.name}|${t.obstacle}|${t.hindrance}|${t.height}`;
  const index = new Map<string, number>([[keyOf(types[0]), 0]]);
  const hexes: BoardHex[] = [];
  const tg: Uint8Array[] = Array.from({ length: W }, () => new Uint8Array(H * boards.length));
  const eg: Uint8Array[] = Array.from({ length: W }, () => new Uint8Array(H * boards.length));
  boards.forEach((b, i) => {
    const remap = b.terrainTypes.map(t => { const k = keyOf(t); if (!index.has(k)) { index.set(k, types.length); types.push(t); } return index.get(k)!; });
    for (const h of b.hexes) hexes.push({ ...h, cy: h.cy + i * H, boardIdx: i, boardId: b.id });
    if (b.hasTerrain) for (let x = 0; x < W; x++) {
      const src = b.terrainGrid[x], eSrc = b.elevationGrid[x];
      for (let y = 0; y < H; y++) { tg[x][i * H + y] = remap[src[y]] ?? 0; eg[x][i * H + y] = eSrc[y]; }
    }
  });
  return { rowPitch: H / 10, hasTerrain: boards.some(b => b.hasTerrain), id: boards.map(b => b.id).join('+'), widthPx: W, heightPx: H * boards.length, hexes, terrainGrid: tg, elevationGrid: eg, terrainTypes: types };
}
