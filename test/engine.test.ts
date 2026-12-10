import test from 'node:test';
import assert from 'node:assert/strict';
import { iftColumnIndex, iftLookup, ccOdds, armorLookup } from '../src/engine/tables.js';
import { applyIftResult, effectiveFactors } from '../src/engine/fire.js';
import { armorColumn, resolveArmor } from '../src/engine/armor.js';
import { hesitationHalts, vehicleHesitationValue } from '../src/engine/hesitation.js';
import { Rng } from '../src/engine/dice.js';

// Rulebook examples (Retro 6th ed.)
test('IFT ex.1: 8 FP, DR5 -> "8"; DR7 -> 6*', () => {
  const c = iftColumnIndex(8);
  assert.deepEqual(iftLookup(c, 5), { kind: 'morale', value: 8, elr: false });
  assert.deepEqual(iftLookup(c, 7), { kind: 'morale', value: 6, elr: true });
});
test('IFT ex.1: "8" breaks 6-6-6 and 6-6-7 but not 9-1 leader', () => {
  const r = applyIftResult({ kind: 'morale', value: 8, elr: false }, [
    { id: 's1', morale: 6, broken: false }, { id: 's2', morale: 7, broken: false }, { id: 'L', morale: 9, broken: false }]);
  assert.deepEqual(r.broken, ['s1', 's2']); assert.deepEqual(r.unaffected, ['L']);
});
test('IFT ex.2: 16 FP, DR 6 modified to 4 -> KIA; DR 9 modified to 7 -> "8"', () => {
  const c = iftColumnIndex(16);
  assert.equal(iftLookup(c, 4).kind, 'kia');
  assert.deepEqual(iftLookup(c, 7), { kind: 'morale', value: 8, elr: false });
});
test('Range modifiers', () => {
  assert.equal(effectiveFactors(6, 'adjacent'), 12);
  assert.equal(effectiveFactors(7, 'long'), 4);
});
test('Close combat odds round against the roller', () => {
  assert.equal(ccOdds(8, 7).label, '1-1');
  assert.equal(ccOdds(7, 8).label, '1-2');
  assert.equal(ccOdds(8, 7).killMax, 5);
  assert.equal(ccOdds(7, 8).killMax, 4);
  assert.equal(ccOdds(1, 9).label, '1-5+');
  assert.equal(ccOdds(12, 2).label, '6-1+');
});
test('Armor ex.1: 75L(17) v T-34 front(11), range 10, open -> col C, To Kill 5', () => {
  const s = { gunFactor: 17, targetArmor: 11, range: 10, targetTem: -1, firerIsGBA: true };
  assert.equal(armorColumn(s), 2);
  assert.equal(armorLookup(armorColumn(s), 6), 5);
});
test('Armor ex.2: It 90L(20) v Valentine(6), range 21, open, -1 leader -> col E, To Kill 7', () => {
  const s = { gunFactor: 20, targetArmor: 6, range: 21, targetTem: -1, armorLeaderDrm: -1, firerIsGBA: false };
  assert.equal(armorColumn(s), 4); assert.equal(armorLookup(4, 14), 7);
});
test('Armor ex.3: B1-bis v PzII side in woods, range 14 -> col E, To Kill 6', () => {
  const s = { gunFactor: 10, targetArmor: 1, range: 14, sideOrRear: true, targetTem: 1, armorLeaderDrm: -1, firerIsGBA: false };
  assert.equal(armorColumn(s), 4); assert.equal(armorLookup(4, 9), 6);
});
test('Hesitation example: 8-1 leader + MG => needs 1-5', () => {
  const c = { leaderDrm: -1, enemyMgInNormalRange: true, closerThanHalfRange: false, anyGreenOrConscript: false, allEliteOrSS: false };
  assert.equal(hesitationHalts(5, c), false); assert.equal(hesitationHalts(6, c), true);
});
test('Vehicle hesitation examples', () => {
  assert.equal(vehicleHesitationValue(13, 8), 5);
  assert.equal(vehicleHesitationValue(17, 11, -2), 4);
  assert.equal(vehicleHesitationValue(17, 0), 9);
});
test('Armor resolves deterministically with seed', () => {
  const a = resolveArmor({ gunFactor: 17, targetArmor: 11, range: 10, targetTem: -1, firerIsGBA: true }, new Rng(42));
  const b = resolveArmor({ gunFactor: 17, targetArmor: 11, range: 10, targetTem: -1, firerIsGBA: true }, new Rng(42));
  assert.deepEqual(a, b);
});
