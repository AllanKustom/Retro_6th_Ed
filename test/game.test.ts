import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/engine/dice.js';
import { Game } from '../src/game/game.js';
import { makeUnit } from '../src/game/rules.js';
import { MapApi } from '../src/game/types.js';
import { TerrainClass } from '../src/import/boardMap.js';
import { Nation, PieceKind, Role } from '../src/scenario/types.js';

/** Dice that come from a queue: [white, colored, white, colored, ...] or single d6 values. */
class Fixed extends Rng {
  constructor(public q: number[]) { super(1); }
  d6() { const v = this.q.shift(); if (v === undefined) throw new Error('out of dice'); return v; }
  dr() { const w = this.d6(), c = this.d6(); return { white: w, colored: c, total: w + c, doubles: w === c }; }
  next() { return 0; }
}
/** h0..hN in a row. */
function line(types: TerrainClass[], noLos: [number, number][] = []): MapApi {
  const k = (i: number) => 'h' + i, idx = (s: string) => +s.slice(1);
  return { keys: () => types.map((_, i) => k(i)), hex: s => (types[idx(s)] ? { key: s, name: s.toUpperCase(), terrain: types[idx(s)], level: 0 } : undefined),
    neighbors: s => [idx(s) - 1, idx(s) + 1].filter(i => i >= 0 && i < types.length).map(k), range: (a, b) => Math.abs(idx(a) - idx(b)),
    los: (a, b) => !noLos.some(([x, y]) => (x === idx(a) && y === idx(b)) || (x === idx(b) && y === idx(a))) };
}
let n = 1;
const U = (role: Role, nation: Nation, kind: PieceKind, label: string, hex: number) => makeUnit(n++, role, nation, kind, label, 'h' + hex);
const opts = { selfRally: false, elr: { attacker: 8, defender: 8 } };
const mk = (map: MapApi, units: ReturnType<typeof U>[], dice: number[], first: Role = 'attacker') => new Game(map, units, ['attacker', 'defender'], first, new Fixed(dice), opts, 6);
const toMove = (g: Game) => { g.nextPhase(); };   // rally -> move
const toFire = (g: Game) => { g.nextPhase(); g.nextPhase(); };

test('phase order and turn counter', () => {
  const g = mk(line(['open', 'open']), [U('attacker', 'Germany', 'squad', '4-6-7', 0), U('defender', 'USSR', 'squad', '4-4-7', 1)], Array(400).fill(5));
  const seen: string[] = [`${g.active}:${g.phase}`];
  for (let i = 0; i < 10; i++) { g.nextPhase(); seen.push(`${g.active}:${g.phase}`); }
  assert.deepEqual(seen.slice(0, 6), ['attacker:rally', 'attacker:move', 'attacker:fire', 'attacker:defensive', 'attacker:cc', 'defender:rally']);
  assert.equal(g.turn, 2); assert.equal(g.active, 'attacker');
});
test('game ends after the last turn', () => {
  const g = mk(line(['open', 'open']), [U('attacker', 'Germany', 'squad', '4-6-7', 0)], []);
  for (let i = 0; i < 60 && !g.over; i++) g.nextPhase();
  assert.equal(g.over, true); assert.equal(g.turn, 7);
});

test('Hesitation example: 8-1 leader and LMG in range -> pass on 5, halt on 6', () => {
  for (const [die, halted] of [[5, false], [6, true]] as const) {
    const map = line(['stoneBuilding', 'open', 'open', 'open', 'open', 'open', 'open', 'open']);
    const sq = [U('attacker', 'Germany', 'squad', '4-6-7', 0), U('attacker', 'Germany', 'squad', '4-6-7', 0), U('attacker', 'Germany', 'leader', '8-1', 0)];
    const g = mk(map, [...sq, U('defender', 'USSR', 'squad', '4-4-7', 6), U('defender', 'USSR', 'sw', 'LMG', 6)], [die]);
    toMove(g);   // enemy at h6 range 6: hex h1 is 5 away, in normal range; h1 is not closer than half range (3)
    const r = g.moveStep(sq.map(u => u.id), 'h1');
    assert.equal(r.ok, true); assert.equal(sq[0].hex, halted ? 'h0' : 'h1', `die ${die}`); assert.equal(sq[0].halted, halted);
  }
});
test('Hesitation: conscripts +1, elite -1 (all elite enter automatically)', () => {
  const map = line(['stoneBuilding', 'open', 'open', 'open', 'open', 'open', 'open']);
  const green = U('attacker', 'Germany', 'squad', '4-3-6', 0), g1 = mk(map, [green, U('defender', 'USSR', 'squad', '4-4-7', 5)], [5]);
  toMove(g1); g1.moveStep([green.id], 'h1'); assert.equal(green.halted, true);   // 5+1 = 6 halts
  const elite = U('attacker', 'Germany', 'squad', '8-3-8', 0), g2 = mk(map, [elite, U('defender', 'USSR', 'squad', '4-4-7', 5)], [6]);
  toMove(g2); g2.moveStep([elite.id], 'h1'); assert.equal(elite.hex, 'h1');       // 6-1 = 5 passes
});
test('Halt stays in force for that hex for the rest of the phase', () => {
  const map = line(['stoneBuilding', 'open', 'open', 'open', 'open', 'open', 'open']);
  const a = U('attacker', 'Germany', 'squad', '4-6-7', 0), b = U('attacker', 'Germany', 'squad', '8-3-8', 0);
  const g = mk(map, [a, b, U('defender', 'USSR', 'squad', '4-4-7', 5)], [6]);
  toMove(g); g.moveStep([a.id], 'h1'); assert.equal(a.halted, true);
  g.moveStep([b.id], 'h1'); assert.equal(b.halted, true); assert.equal(b.hex, 'h0');   // elite, but hex is halted
});
test('Movement points: 4 for squads, 6 with a leader; woods cost 2', () => {
  const map = line(['open', 'woods', 'woods', 'woods', 'open']);
  const s = U('attacker', 'Germany', 'squad', '4-6-7', 0), g = mk(map, [s], []); toMove(g);
  assert.equal(g.moveStep([s.id], 'h1').ok, true); assert.equal(g.moveStep([s.id], 'h2').ok, true);
  assert.equal(g.moveStep([s.id], 'h3').ok, false);
  const s2 = U('attacker', 'Germany', 'squad', '4-6-7', 0), l = U('attacker', 'Germany', 'leader', '8-1', 0), g2 = mk(map, [s2, l], []); toMove(g2);
  for (const to of ['h1', 'h2', 'h3']) assert.equal(g2.moveStep([s2.id, l.id], to).ok, true, to);
});
test('Moving adjacent to an unbroken enemy ends movement; cannot enter enemy hex', () => {
  const map = line(['open', 'open', 'open', 'open']);
  const s = U('attacker', 'Germany', 'squad', '4-6-7', 0), g = mk(map, [s, U('defender', 'USSR', 'squad', '4-4-7', 3)], [1, 1, 1, 1]); toMove(g);
  g.moveStep([s.id], 'h1'); const r = g.moveStep([s.id], 'h2'); assert.equal(r.ok, true); assert.equal(s.moveEnded, true);
  assert.equal(g.moveStep([s.id], 'h3').ok, false);
});
test('Stacking limit 3 squads; support weapon needs a carrying squad', () => {
  const map = line(['open', 'open']);
  const three = [0, 1, 2].map(() => U('attacker', 'Germany', 'squad', '4-6-7', 1));
  const four = U('attacker', 'Germany', 'squad', '4-6-7', 0), mg = U('attacker', 'Germany', 'sw', 'MMG', 0);
  const g = mk(map, [...three, four, mg], []); toMove(g);
  assert.match(g.moveStep([four.id], 'h1').msg, /stacking/);
  assert.match(g.moveStep([mg.id], 'h1').msg, /carry/);
});

test('Fire example 1: 8 FP, DR 5 -> "8": breaks 6-6-6 and 6-6-7 in brush, leader unaffected', () => {
  const map = line(['open', 'open', 'open', 'open', 'open', 'brush']);
  const f1 = U('attacker', 'Germany', 'squad', '4-6-7', 0), f2 = U('attacker', 'Germany', 'squad', '4-6-7', 0);
  const t1 = U('defender', 'USA', 'squad', '6-6-6', 5), t2 = U('defender', 'USA', 'squad', '6-6-7', 5), t3 = U('defender', 'USA', 'leader', '9-1', 5);
  const g = mk(map, [f1, f2, t1, t2, t3], [2, 3]); toFire(g);
  const r = g.fire([f1.id, f2.id], 'h5'); assert.equal(r.ok, true, r.msg);
  assert.deepEqual([t1.broken, t2.broken, t3.broken], [true, true, false]);
  assert.equal(t1.hex, 'h5');   // brush is not open ground: no rout
});
test('Fire example 2: 16 FP with 8-1 leader at open hex, DR 6 -> mod 4 -> KIA all three', () => {
  const map = line(['open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open']);
  const brit = [0, 1, 2, 3].map(() => U('attacker', 'Britain', 'squad', '4-5-7', 0));
  const ld = U('attacker', 'Britain', 'leader', '8-1', 0);
  const ital = [U('defender', 'Italy', 'squad', '4-4-7', 4), U('defender', 'Italy', 'squad', '4-4-7', 4), U('defender', 'Italy', 'leader', '9-0', 4)];
  const six = [...brit.slice(0, 3)]; // 12 FP of squads + a MMG (4) = 16
  const mmg = U('attacker', 'Britain', 'sw', 'MMG', 0);
  const g = mk(map, [...six, mmg, ld, ...ital], [3, 3]); toFire(g);
  const pv = g.previewFire('attacker', [...six, mmg], 'h4'); assert.equal(pv.factors, 16); assert.equal(pv.leaderDrm, -1); assert.equal(pv.tem, -1);
  g.fire([...six, mmg].map(u => u.id), 'h4'); assert.ok(ital.every(u => u.dead));
});
test('Range: adjacent doubles, beyond normal halves, beyond double is out of range', () => {
  const map = line(['open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open']);
  const s = U('attacker', 'Germany', 'squad', '4-6-7', 0), e1 = U('defender', 'USSR', 'squad', '4-4-7', 1), e8 = U('defender', 'USSR', 'squad', '4-4-7', 8), e13 = U('defender', 'USSR', 'squad', '4-4-7', 13);
  const g = mk(map, [s, e1, e8, e13], []); toFire(g);
  assert.equal(g.previewFire('attacker', [s], 'h1').factors, 8);   // adjacent: doubled
  assert.equal(g.previewFire('attacker', [s], 'h8').factors, 2);   // range 8 > 6: halved
  assert.equal(g.firersFor('attacker', 'h8').length, 1);
  assert.equal(g.firersFor('attacker', 'h13').length, 0);          // 13 > 12: out of range
});
test('Cowering: natural doubles without a leader drop a column', () => {
  const map = line(['open', 'open', 'open', 'open']);
  const a = U('attacker', 'Germany', 'squad', '4-6-7', 0), b = U('attacker', 'Germany', 'squad', '4-6-7', 0), d = U('defender', 'USSR', 'squad', '4-4-7', 2);
  const g = mk(map, [a, b, d], [3, 3]); toFire(g);   // 8 FP at range 2 -> column 8; doubles -> column 6; DR 6 -1 TEM = 5 -> 7 on col 6? ("--" at 5 on col 6? result 7*? )
  g.fire([a.id, b.id], 'h2'); assert.match(g.log.join('\n'), /cowered/);
});
test('Rout: broken in open ground runs to cover along a route out of the enemy\'s sight', () => {
  const map = line(['woods', 'open', 'open', 'open', 'open', 'open', 'open', 'open'], [[7, 2], [7, 1], [7, 0]]);
  const v = U('defender', 'USSR', 'squad', '4-4-7', 3), a = [U('attacker', 'Germany', 'squad', '4-6-7', 7), U('attacker', 'Germany', 'squad', '4-6-7', 7)];
  const g = mk(map, [v, ...a], [3, 2]); toFire(g);   // 8 FP at range 4 -> col 8, DR 5 -1 TEM = 4 -> 10 -> breaks (morale 7)
  g.fire(a.map(u => u.id), 'h3'); assert.equal(v.broken, true); assert.equal(v.hex, 'h0', g.log.join('|'));
});
test('Rout: if every route to cover is in view of an unbroken enemy, the routing unit is eliminated', () => {
  const map = line(['woods', 'open', 'open', 'open', 'open', 'open', 'open', 'open']);
  const v = U('defender', 'USSR', 'squad', '4-4-7', 3), a = [U('attacker', 'Germany', 'squad', '4-6-7', 7), U('attacker', 'Germany', 'squad', '4-6-7', 7)];
  const g = mk(map, [v, ...a], [3, 2]); toFire(g); g.fire(a.map(u => u.id), 'h3');
  assert.equal(v.dead, true, g.log.join('|'));
});
test('MG rate of fire: colored die <= ROF lets the MG fire again; natural 12 breaks it down', () => {
  const map = line(['open', 'open', 'open', 'open']);
  const sq = U('attacker', 'Germany', 'squad', '4-6-7', 0), hmg = U('attacker', 'Germany', 'sw', 'HMG', 0), e = U('defender', 'USSR', 'squad', '4-4-7', 3);
  const g = mk(map, [sq, hmg, e], [5, 3, 4, 2]); toFire(g);   // first attack: white5 colored3 (<= ROF 3)
  g.fire([sq.id, hmg.id], 'h3'); assert.equal(hmg.rofReady, true);
  assert.equal(g.firersFor('attacker', 'h3').includes(sq), false); assert.equal(g.firersFor('attacker', 'h3').includes(hmg), true);
  const g2 = mk(map, [U('attacker', 'Germany', 'squad', '4-6-7', 0), U('attacker', 'Germany', 'sw', 'HMG', 0), U('defender', 'USSR', 'squad', '4-4-7', 3)], [6, 6]); toFire(g2);
  const mg2 = g2.units[1]; g2.fire([g2.units[0].id, mg2.id], 'h3'); assert.equal(mg2.brokenDown, true);
});
test('Defensive fire: hits the closest enemy hex within 3', () => {
  const map = line(['open', 'open', 'open', 'open', 'open', 'open']);
  const near = U('attacker', 'Britain', 'squad', '4-5-7', 2), far = U('attacker', 'Britain', 'squad', '4-5-7', 3), d = U('defender', 'Germany', 'squad', '4-6-7', 0);
  const g = mk(map, [near, far, d], [6, 5]); g.nextPhase(); g.nextPhase(); g.nextPhase();   // -> defensive fire runs on entry
  assert.match(g.log.join('\n'), /Defensive fire: H0 → H2/);
});
test('Close combat: simultaneous, KIA within kill range; locked in melee otherwise', () => {
  const map = line(['open', 'open']);
  const f = [U('attacker', 'France', 'squad', '4-5-7', 1), U('attacker', 'France', 'squad', '4-5-7', 1)], gm = [U('defender', 'Germany', 'squad', '4-6-7', 1), U('defender', 'Germany', 'sw', 'LMG', 1)];
  const g = mk(map, [...f, ...gm], [2, 3, 6, 6]);   // French 8 v 7 -> 1-1 (kill on <=5): roll 5 kills; Germans 7 v 8 -> 1-2 (kill on <=4): roll 12 fails (hex has 8 v 7 = 4+... )
  g.nextPhase(); g.nextPhase(); g.nextPhase(); g.nextPhase();   // to cc (defensive fire none: same hex)
  const r = g.resolveCloseCombat(); assert.equal(r.ok, true);
  assert.ok(gm.every(u => u.dead)); assert.ok(f.every(u => !u.dead));
});
test('Rally: leader -1 -> rallies on DR 8, not 9; Desperation Morale +2 (British example)', () => {
  const map = line(['open', 'open', 'open', 'open']);
  const mk1 = (dr: number[]) => { const b = U('attacker', 'Germany', 'squad', '4-6-7', 0), l = U('attacker', 'Germany', 'leader', '8-1', 0); b.broken = true;
    return { g: mk(map, [b, l], dr), b }; };
  let t = mk1([4, 4]); t.g.rallyUnit(t.b.id); assert.equal(t.b.broken, false);
  t = mk1([4, 5]); t.g.rallyUnit(t.b.id); assert.equal(t.b.broken, true);
  const b = U('attacker', 'Britain', 'squad', '4-5-7', 0), l = U('attacker', 'Britain', 'leader', '8-0', 0), e = U('defender', 'Germany', 'squad', '8-3-8', 2); b.broken = true;
  const g = mk(map, [b, l, e], [2, 3]); g.rallyUnit(b.id); assert.equal(b.broken, false);   // DR 5 + 2 = 7 <= 7
  const b2 = U('attacker', 'Britain', 'squad', '4-5-7', 0), l2 = U('attacker', 'Britain', 'leader', '8-0', 0), e2 = U('defender', 'Germany', 'squad', '8-3-8', 2); b2.broken = true;
  const g2 = mk(map, [b2, l2, e2], [3, 3]); g2.rallyUnit(b2.id); assert.equal(b2.broken, true);       // DR 6 + 2 = 8 > 7
});
test('Rally: a broken squad without a leader cannot rally unless self-rally is on', () => {
  const map = line(['open', 'open']); const b = U('attacker', 'Germany', 'squad', '4-6-7', 0); b.broken = true;
  const g = mk(map, [b], [1, 1]); assert.equal(g.rallyUnit(b.id).ok, false);
});
