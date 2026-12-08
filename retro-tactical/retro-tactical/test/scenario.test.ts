import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS, scenarioById } from '../src/scenario/scenarios.js';
import { parseForce, countSquads } from '../src/scenario/force.js';
import { generateLeaders, generateSupportWeapons, leaderCount, armorLeaderFor } from '../src/scenario/generator.js';
import { squadCost } from '../src/scenario/unitValues.js';

test('there are 15 scenarios, R-A to R-O, and every force string parses', () => {
  assert.deepEqual(SCENARIOS.map(s => s.id), 'ABCDEFGHIJKLMNO'.split('').map(c => 'R-' + c));
  for (const s of SCENARIOS) for (const [role, opts] of Object.entries(s.options)) {
    assert.ok(s.roles.includes(role as never), `${s.id} role ${role}`);
    for (const o of opts) { const f = parseForce(o.force); assert.ok(f.pieces.length > 0, `${s.id} ${role}`); assert.ok(o.elr >= 6 && o.elr <= 10); }
  }
});
test('R-A counts match the book', () => {
  const s = scenarioById('R-A')!;
  assert.equal(countSquads(parseForce(s.options.defender[0].force)), 10);
  assert.equal(countSquads(parseForce(s.options.attacker[0].force)), 28);
  assert.equal(parseForce(s.options.defender[0].force).pieces.filter(p => p.kind === 'leader').length, 4);
});
test('R-G Marines: 38 squads, 8 leaders; R-E has a variable assault-engineer count', () => {
  const g = parseForce(scenarioById('R-G')!.options.attacker[0].force);
  assert.equal(countSquads(g), 38); assert.equal(g.pieces.filter(p => p.kind === 'leader').length, 8);
  const e = parseForce(scenarioById('R-E')!.options.attacker[0].force);
  assert.equal(e.pieces[0].qty, null); assert.equal(e.pieces[0].tag, 'AE');
});
test('point-buy scenarios carry a budget', () => {
  assert.equal(parseForce(scenarioById('R-K')!.options.axis[0].force).points, 117);
  assert.equal(parseForce(scenarioById('R-O')!.options.axis[0].force).points, 157);
});
test('squad costs match rulebook examples', () => {
  assert.equal(squadCost('Germany', '4-6-8'), 13); assert.equal(squadCost('Germany', '4-6-7'), 10);
  assert.equal(squadCost('Japan', '4-4-8'), 16); assert.equal(squadCost('Japan', '4-4-7') * 4, 52);
  assert.equal(squadCost('Germany', '4-6-8', { assaultEngineer: true }), 26);
  assert.equal(squadCost('Germany', '4-6-7', { half: true }), 5);
});
test('Leader generation: 41 German squads -> ten leaders (7-0, 3x8-0, 3x8-1, 2x9-1, 9-2)', () => {
  assert.equal(leaderCount('Germany', { squads: 41 }), 10);
  const l = generateLeaders('Germany', { squads: 41 }).sort();
  assert.deepEqual(l, ['7-0', '8-0', '8-0', '8-0', '8-1', '8-1', '8-1', '9-1', '9-1', '9-2']);
});
test('Leader generation: British seven leaders; USA four; quality adjustments', () => {
  assert.deepEqual(generateLeaders('Britain', { squads: 35 }), ['8-1', '8-0', '8-0', '9-1', '9-1', '9-2', '8-1']);
  assert.deepEqual(generateLeaders('USA', { squads: 22 }), ['7-0', '8-1', '8-0', '9-1']);
  assert.equal(leaderCount('Germany', { squads: 41, lowQualityShare: 0.5 }), 8);  // LGR 5 -> 8
  assert.equal(leaderCount('Germany', { squads: 41, eliteShare: 0.6 }), 13);      // LGR 3 -> 13
});
test('Support weapon generation: 41 Germans', () => {
  const sw = generateSupportWeapons('Germany', 41);
  assert.equal(sw.lmg, 8); assert.equal(sw.mmg, 4); assert.equal(sw.hmg, 3); assert.equal(sw.bazPzsk, 5); assert.equal(sw.atr, 6);
  assert.equal(sw.ft, undefined);
});
test('Assault engineers: 9 Russian AE -> 1 FT, 2 DC', () => {
  const sw = generateSupportWeapons('USSR', 40, 9); assert.equal(sw.ft, 1); assert.equal(sw.dc, 2);
});
test('Armor leader table: British 1942 DR 8 none, DR 4 -> 9-1; modifiers', () => {
  assert.equal(armorLeaderFor(8, 'Britain', 1942), null); assert.equal(armorLeaderFor(4, 'Britain', 1942), '9-1');
  assert.equal(armorLeaderFor(4, 'USSR', 1942), '8-1'); assert.equal(armorLeaderFor(4, 'USSR', 1944), '9-1');
  assert.equal(armorLeaderFor(2, 'France', 1940), '9-1');
});
import { validateScenario } from '../src/scenario/validate.js';
test('validator accepts all built-in scenarios and rejects bad ones', () => {
  for (const s of SCENARIOS) assert.deepEqual(validateScenario(s), [], s.id);
  const bad = validateScenario({ id: 'X', name: 'Y', roles: ['a', 'b'], boards: { count: 5 }, balance: [], options: { a: [{ nation: 'Narnia', force: '4-6-7 x2; ???', elr: 'hi', san: 3, setup: '' }] } });
  assert.ok(bad.some(m => m.includes('boards.count')) && bad.some(m => m.includes('Narnia')) && bad.some(m => m.includes('Unrecognised')) && bad.some(m => m.includes('options.b')));
});
