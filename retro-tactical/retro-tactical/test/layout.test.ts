import test from 'node:test';
import assert from 'node:assert/strict';
import { syntheticBoard } from '../src/import/boardMap.js';
import { mergeBoards } from '../src/import/mergeBoards.js';
import { placementProblem, Layout } from '../src/scenario/layout.js';
import { scenarioById } from '../src/scenario/scenarios.js';

const hex = (m: ReturnType<typeof mergeBoards>, name: string, boardIdx = 0) => m.hexes.find(h => h.name === name && (h.boardIdx ?? 0) === boardIdx)!;
const one = mergeBoards([syntheticBoard('bd02', 1800, 645)]);

test('synthetic board has the standard A..GG grid', () => {
  assert.ok(hex(one, 'A1') && hex(one, 'GG5') && hex(one, 'Q5') && hex(one, 'FF10'));
});
test('R-B: attacker within 8 hexes of entry edge (rows Y-FF when exit is left)', () => {
  const s = scenarioById('R-B')!, l: Layout = { boardCount: 1, ownHalf: {}, ownBoard: {}, exitEdge: 'left' };
  const ctx = { map: one, layout: l, scenario: s, role: 'attacker' as const }, o = s.options.attacker[0];
  assert.equal(placementProblem(ctx, hex(one, 'Y5'), o), null);
  assert.equal(placementProblem(ctx, hex(one, 'FF5'), o), null);
  assert.notEqual(placementProblem(ctx, hex(one, 'X5'), o), null);
  const dctx = { ...ctx, role: 'defender' as const }, d = s.options.defender[0];
  assert.equal(placementProblem(dctx, hex(one, 'B5'), d), null);   // rows B-E near exit
  assert.equal(placementProblem(dctx, hex(one, 'P5'), d), null);   // up-to-five counters anywhere in B-P
  assert.notEqual(placementProblem(dctx, hex(one, 'R5'), d), null);
});
test('R-A: row Q forbidden; own half enforced; defender must be in/next to buildings', () => {
  const s = scenarioById('R-A')!, l: Layout = { boardCount: 1, ownHalf: { defender: 'right', attacker: 'left' }, ownBoard: {} };
  const ctx = { map: one, layout: l, scenario: s, role: 'attacker' as const }, a = s.options.attacker[0];
  assert.equal(placementProblem(ctx, hex(one, 'D4'), a), null);
  assert.notEqual(placementProblem(ctx, hex(one, 'Q4'), a), null);
  assert.notEqual(placementProblem(ctx, hex(one, 'W4'), a), null);   // enemy half, not a building (no terrain = open)
  assert.notEqual(placementProblem({ ...ctx, role: 'defender' }, hex(one, 'W4'), s.options.defender[0]), null);  // needs a building
});
test('R-D: British within 7 of row Q on own side; Japanese not within 2 of Q', () => {
  const s = scenarioById('R-D')!, l: Layout = { boardCount: 1, ownHalf: { defender: 'left', attacker: 'right' }, ownBoard: {} };
  const dctx = { map: one, layout: l, scenario: s, role: 'defender' as const }, d = s.options.defender[0];
  assert.equal(placementProblem(dctx, hex(one, 'J5'), d), null);   // 6 from Q
  assert.notEqual(placementProblem(dctx, hex(one, 'H5'), d), null);   // 8 from Q
  const actx = { ...dctx, role: 'attacker' as const }, a = s.options.attacker[0];
  assert.notEqual(placementProblem(actx, hex(one, 'R5'), a), null);   // 1 from Q
  assert.equal(placementProblem(actx, hex(one, 'S5'), a), null);
});
test('two boards joined: seam and outer-edge rules (R-H, R-I)', () => {
  const two = mergeBoards([syntheticBoard('bd01', 1800, 645), syntheticBoard('bd02', 1800, 645)]);
  assert.equal(two.heightPx, 1290);
  const s = scenarioById('R-H')!, l: Layout = { boardCount: 2, ownHalf: {}, ownBoard: { attacker: 0, defender: 1 } };
  const a = { map: two, layout: l, scenario: s, role: 'attacker' as const }, ao = s.options.attacker[0];
  assert.equal(placementProblem(a, hex(two, 'M2', 0), ao), null);           // row 2 from outer edge
  assert.notEqual(placementProblem(a, hex(two, 'M8', 0), ao), null);        // too far from outer edge
  assert.notEqual(placementProblem(a, hex(two, 'M2', 1), ao), null);        // wrong board
  const d = { ...a, role: 'defender' as const }, dopt = s.options.defender[0];
  assert.equal(placementProblem(d, hex(two, 'M8', 1), dopt), null);         // anywhere on own board
  assert.equal(placementProblem(d, hex(two, 'M9', 0), dopt), null);         // enemy board, within 5 of seam (bottom rows)
  assert.notEqual(placementProblem(d, hex(two, 'M3', 0), dopt), null);
});
test('three boards: defender middle plus chosen side board; attacker the other (R-N)', () => {
  const three = mergeBoards([1, 2, 3].map(i => syntheticBoard('bd0' + i, 1800, 645)));
  const s = scenarioById('R-N')!, l: Layout = { boardCount: 3, ownHalf: {}, ownBoard: {}, sideOwn: 0 };
  const d = { map: three, layout: l, scenario: s, role: 'defender' as const }, dopt = s.options.defender[0];
  assert.equal(placementProblem(d, hex(three, 'M5', 1), dopt), null);
  assert.equal(placementProblem(d, hex(three, 'M5', 0), dopt), null);
  assert.notEqual(placementProblem(d, hex(three, 'M5', 2), dopt), null);
  assert.equal(placementProblem({ ...d, role: 'attacker' }, hex(three, 'M5', 2), s.options.attacker[0]), null);
});
test('offboard forces cannot be placed (R-F attacker, R-J paratroops)', () => {
  const s = scenarioById('R-F')!, l: Layout = { boardCount: 1, ownHalf: {}, ownBoard: {} };
  assert.notEqual(placementProblem({ map: one, layout: l, scenario: s, role: 'attacker' }, hex(one, 'M5'), s.options.attacker[0]), null);
});
