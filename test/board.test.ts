import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyTerrain, lineOfSight, hexRange, BoardData, BoardHex } from '../src/import/boardMap.js';

// synthetic 320x645 mini-board: open ground with a woods strip across x=150..170
function mini(): BoardData {
  const W = 1800, H = 645;
  const terrainGrid = Array.from({ length: W }, (_, x) => new Uint8Array(H).fill(x >= 250 && x <= 270 ? 1 : 0));
  const elevationGrid = Array.from({ length: W }, () => new Uint8Array(H));
  const mk = (name: string, col: number, row: number, cx: number, cy: number): BoardHex =>
    ({ name, col, row, cx, cy, terrainName: 'Open Ground', terrainClass: 'open', level: 0 });
  return { hasTerrain: true, id: 'mini', widthPx: W, heightPx: H, terrainGrid, elevationGrid,
    terrainTypes: [{ name: 'Open Ground', obstacle: false, hindrance: false, height: 0 }, { name: 'Woods', obstacle: true, hindrance: false, height: 1 }],
    hexes: [mk('A', 0, 1, 100, 100), mk('B', 2, 1, 212, 100), mk('C', 4, 1, 325, 100), mk('D', 1, 1, 156, 132)] };
}
test('classify terrain names to Retro classes', () => {
  assert.equal(classifyTerrain('Wooden Building, 2 Level'), 'woodenBuilding');
  assert.equal(classifyTerrain('Stone Building'), 'stoneBuilding');
  assert.equal(classifyTerrain('Woods'), 'woods');
  assert.equal(classifyTerrain('Open Ground'), 'open');
  assert.equal(classifyTerrain('Paved Road'), 'road');
});
test('LOS: open line is clear; woods between blocks', () => {
  const b = mini(); const [a, near, far] = b.hexes;
  assert.equal(lineOfSight(b, a, near).clear, true);
  assert.equal(lineOfSight(b, a, far).clear, false);
});
test('range from pixel centres', () => {
  const b = mini(); const [a, two, four, diag] = b.hexes;
  assert.equal(hexRange(b, a, two), 2);
  assert.equal(hexRange(b, a, four), 4);
  assert.equal(hexRange(b, a, diag), 1);
});
