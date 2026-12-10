import { Rng } from '../engine/dice.js';
import { resolveFire, applyIftResult } from '../engine/fire.js';
import { resolveCloseCombat } from '../engine/closecombat.js';
import { elrCheck } from '../engine/elr.js';
import { Role } from '../scenario/types.js';
import { GameOptions, MapApi, Phase, PHASES, Result, Unit } from './types.js';
import { engineNation, foeOf, isOpen, isPersonnel, moveCost, stackProblem, temOf } from './rules.js';

const ok = (msg: string): Result => ({ ok: true, msg }), no = (msg: string): Result => ({ ok: false, msg });

export class Game {
  turn = 1; phase: Phase = 'rally'; active: Role; over = false; log: string[] = [];
  haltedHexes = new Set<string>();
  constructor(public map: MapApi, public units: Unit[], public roles: [Role, Role], public first: Role, public rng: Rng, public opts: GameOptions, public maxTurns?: number) {
    this.active = first; this.say(`Turn 1 - ${this.active}: Rally phase.`);
  }
  say(s: string) { this.log.push(s); }

  // ---------- queries ----------
  live(role?: Role) { return this.units.filter(u => !u.dead && u.hex !== null && (!role || u.role === role)); }
  at(key: string, role?: Role) { return this.live(role).filter(u => u.hex === key); }
  foe(r: Role) { return foeOf(this.roles, r); }
  name(key: string) { return this.map.hex(key)?.name ?? key; }
  inMelee(u: Unit) { return !!u.hex && this.at(u.hex, this.foe(u.role)).some(isPersonnel) && this.at(u.hex, u.role).some(isPersonnel) && this.at(u.hex, this.foe(u.role)).length > 0; }
  /** Units that can shoot at hesitation / rout / desperation checks: unbroken squads and operated MGs. */
  shooters(role: Role) {
    const out: { u: Unit; range: number; mg: boolean }[] = [];
    for (const u of this.live(role)) {
      if (u.broken) continue;
      if (u.mmc) out.push({ u, range: u.range, mg: false });
      else if (u.mg && !u.brokenDown && this.at(u.hex!, role).some(x => x.mmc && !x.broken)) out.push({ u, range: u.range, mg: true });
    }
    return out;
  }
  exposedTo(role: Role, key: string) { return this.shooters(role).filter(s => this.map.range(s.u.hex!, key) <= s.range && this.map.los(s.u.hex!, key)); }
  private kill(u: Unit) { u.dead = true; u.hex = null; }

  // ---------- phase flow ----------
  private newSegment() {
    for (const u of this.live(this.active)) Object.assign(u, { mfUsed: 0, moved: false, halted: false, fired: false, rofReady: false, advanced: false, hesitated: false, moveEnded: false, repairTried: false });
    this.haltedHexes.clear();
  }
  nextPhase(): Result {
    if (this.over) return no('The game is over.');
    if (this.phase === 'cc') this.resolveCloseCombat();
    const i = PHASES.indexOf(this.phase);
    if (i < PHASES.length - 1) {
      this.phase = PHASES[i + 1];
      if (this.phase === 'defensive') this.defensiveFire();
    } else {
      this.active = this.foe(this.active);
      if (this.active === this.first) { this.turn++; if (this.maxTurns && this.turn > this.maxTurns) { this.over = true; this.say(`Game length reached after turn ${this.maxTurns}. Check the scenario's victory conditions.`); return ok('over'); } }
      this.phase = 'rally'; this.newSegment(); this.say(`--- Turn ${this.turn}: ${this.active} ---`);
    }
    return ok(`${this.active}: ${this.phase} phase`);
  }

  // ---------- rally ----------
  rallyChance(u: Unit) {
    const leaders = this.at(u.hex!, u.role).filter(x => x.smc && !x.broken && x !== u);
    const lead = leaders.length ? Math.min(...leaders.map(l => l.drm)) : 0;
    let drm = lead, why: string[] = []; if (lead) why.push(`leader ${lead}`);
    const can = leaders.length > 0 || u.kind === 'leader' || this.opts.selfRally;
    if (!leaders.length && u.mmc && this.opts.selfRally) { drm += 1; why.push('self-rally +1'); }
    if (u.mmc && this.exposedTo(this.foe(u.role), u.hex!).length) { drm += 2; why.push('desperation +2'); }
    return { can, drm, why, needed: u.morale - drm };
  }
  rallyUnit(id: number): Result {
    const u = this.units.find(x => x.id === id);
    if (this.phase !== 'rally' || !u || u.dead || !u.broken || u.role !== this.active || !u.hex) return no('That unit cannot rally now.');
    const c = this.rallyChance(u);
    if (!c.can) return no(`${u.label} has no leader to rally it.`);
    const dr = this.rng.dr(), mod = dr.total + c.drm;
    if (mod <= u.morale) { u.broken = false; this.say(`${this.name(u.hex)} ${u.label} rallies (DR ${dr.total}${c.drm ? (c.drm > 0 ? '+' : '') + c.drm : ''} = ${mod} vs morale ${u.morale}).${dr.total === 2 ? ' (Natural 2: a Hero would be created - not implemented.)' : ''}`); return ok('rallied'); }
    this.say(`${this.name(u.hex)} ${u.label} fails to rally (DR ${dr.total}${c.drm ? (c.drm > 0 ? '+' : '') + c.drm : ''} = ${mod} vs morale ${u.morale}).`); return ok('failed');
  }
  rallyAll(): Result {
    let n = 0; for (const u of this.live(this.active).filter(x => x.broken && !x.mg)) { if (this.rallyChance(u).can) { this.rallyUnit(u.id); n++; } }
    return ok(n ? `${n} rally attempt(s).` : 'No broken units that can rally.');
  }
  repairAll(): Result {
    let n = 0;
    for (const u of this.live(this.active).filter(x => x.mg && x.brokenDown && !x.repairTried)) {
      if (!this.at(u.hex!, u.role).some(x => isPersonnel(x) && !x.broken)) continue;
      u.repairTried = true; n++; const d = this.rng.d6();
      if (d === 1) { u.brokenDown = false; this.say(`${this.name(u.hex!)} ${u.label} repaired.`); } else if (d === 6) { this.say(`${this.name(u.hex!)} ${u.label} is beyond repair and removed.`); this.kill(u); } else this.say(`${this.name(u.hex!)} ${u.label} repair fails (${d}).`);
    }
    return ok(n ? `${n} repair attempt(s).` : 'Nothing to repair.');
  }

  // ---------- movement ----------
  private groupProblem(group: Unit[], mode: 'move' | 'cc'): string | null {
    if (!group.length) return 'Select units first.';
    const key = group[0].hex;
    for (const u of group) {
      if (u.dead || u.role !== this.active) return 'Those units are not yours to move.';
      if (u.hex !== key) return 'Units must start in the same hex.';
      if (u.broken) return 'Broken units cannot move.';
      if (!isPersonnel(u) && u.kind !== 'sw') return `${u.label} cannot move in this version.`;
      if (this.inMelee(u)) return 'Units locked in melee cannot move.';
      if (mode === 'move' && (u.halted || u.moveEnded)) return 'Those units have ended their movement.';
      if (mode === 'cc' && u.advanced) return 'Those units have already advanced.';
    }
    const carriers = group.filter(u => u.mmc).length, sw = group.filter(u => u.kind === 'sw').length;
    if (sw > carriers) return 'Each squad can carry only one support weapon.';
    return null;
  }
  moveStep(ids: number[], to: string): Result {
    if (this.phase !== 'move') return no('Not the movement phase.');
    const group = ids.map(i => this.units.find(u => u.id === i)!).filter(Boolean);
    const bad = this.groupProblem(group, 'move'); if (bad) return no(bad);
    const from = group[0].hex!, t = this.map.hex(to)!;
    if (!this.map.neighbors(from).includes(to)) return no('Move one hex at a time into an adjacent hex.');
    if (this.at(to, this.foe(this.active)).length) return no('Cannot enter an enemy-occupied hex in the movement phase (use Close Combat advance).');
    const cost = moveCost(t.terrain, t.level > (this.map.hex(from)?.level ?? 0));
    if (cost === null) return no('That terrain cannot be entered.');
    const hasLeader = group.some(u => u.smc && !u.broken);
    const mfOf = (u: Unit) => (u.mmc ? (hasLeader ? 6 : 4) : u.smc ? 6 : 99);
    const members = group.filter(u => u.mmc || u.smc);
    for (const u of members) {
      const need = cost === 'all' ? 1 : cost;
      if (u.mfUsed + need > mfOf(u)) return no(`${u.label} does not have enough movement points (${mfOf(u) - u.mfUsed} left, needs ${need}).`);
    }
    const sp = stackProblem(this.at(to, this.active), group); if (sp) return no(sp);
    // hesitation
    if (isOpen(t.terrain) && members.some(u => !u.hesitated)) {
      const seen = this.exposedTo(this.foe(this.active), to);
      if (seen.length) {
        const mmc = members.filter(u => u.mmc);
        const drm = Math.min(0, ...members.filter(u => u.smc).map(l => l.drm)) + (seen.some(s => s.mg) ? 1 : 0) + (seen.some(s => this.map.range(s.u.hex!, to) < s.range / 2) ? 1 : 0)
          + (mmc.some(u => u.quality === 'green') ? 1 : 0) - (mmc.length && mmc.every(u => u.quality === 'elite') ? 1 : 0);
        const auto = this.haltedHexes.has(to), die = auto ? 6 : this.rng.d6();
        if (auto || die + drm >= 6) {
          for (const u of group) u.halted = true; this.haltedHexes.add(to);
          const m = `${this.name(from)}: HALTED entering ${t.name}${auto ? ' (hex already halted)' : ` (die ${die}${drm ? (drm > 0 ? '+' : '') + drm : ''} = ${die + drm})`}.`; this.say(m); return ok(m);
        }
        this.say(`${this.name(from)} → ${t.name}: hesitation passed (die ${die}${drm ? (drm > 0 ? '+' : '') + drm : ''} = ${die + drm}).`);
        for (const u of group) u.hesitated = true;
      }
    }
    for (const u of group) { u.hex = to; u.moved = true; if (u.mmc || u.smc) u.mfUsed += cost === 'all' ? mfOf(u) - u.mfUsed : cost; }
    const nearEnemy = this.map.neighbors(to).some(n => this.at(n, this.foe(this.active)).some(e => !e.broken && isPersonnel(e)));
    if (nearEnemy || cost === 'all') for (const u of group) u.moveEnded = true;
    return ok(`Moved to ${t.name}${nearEnemy ? ' (adjacent to enemy: movement ends)' : ''}.`);
  }

  // ---------- fire ----------
  private canShoot(u: Unit, fp: boolean) {
    if (u.dead || u.broken || !u.hex || u.moved || u.halted || this.inMelee(u)) return false;
    if (u.mmc) return !u.fired;
    if (u.mg) return !u.brokenDown && (!u.fired || u.rofReady) && this.at(u.hex, u.role).some(x => x.mmc && !x.broken);
    return false || (fp && false);
  }
  /** Units of `role` that could fire at `target` right now (LOS and within double range). */
  firersFor(role: Role, target: string, maxRange = 99): Unit[] {
    return this.live(role).filter(u => this.canShoot(u, true) && u.hex !== target && this.map.range(u.hex!, target) <= Math.min(2 * u.range, maxRange) && this.map.los(u.hex!, target));
  }
  previewFire(role: Role, firers: Unit[], target: string) {
    let raw = 0; for (const f of firers) { const d = this.map.range(f.hex!, target); raw += f.fp * (d === 1 ? 2 : d <= f.range ? 1 : 0.5); }
    const hexes = new Set(firers.map(f => f.hex)), leaders = this.live(role).filter(l => l.smc && !l.broken && hexes.has(l.hex));
    const t = this.map.hex(target)!;
    return { factors: Math.ceil(raw), leaderDrm: leaders.length ? Math.min(...leaders.map(l => l.drm)) : 0, directed: leaders.length > 0, tem: temOf(t.terrain), terrain: t.terrain };
  }
  fire(ids: number[], target: string): Result {
    if (this.phase !== 'fire') return no('Not the fire phase.');
    const firers = ids.map(i => this.units.find(u => u.id === i)!).filter(Boolean);
    if (!firers.length) return no('Select firing units.');
    if (!this.at(target, this.foe(this.active)).length) return no('No enemy in that hex.');
    for (const f of firers) if (f.role !== this.active || !this.firersFor(this.active, target).includes(f)) return no(`${f.label} cannot fire at that hex (no LOS, out of range, already fired, moved, or broken).`);
    return ok(this.attack(this.active, firers, target, 'Fire'));
  }
  /** Resolve one fire attack; returns a one-line summary (also logged). */
  private attack(role: Role, firers: Unit[], target: string, label: string): string {
    const pv = this.previewFire(role, firers, target), foeRole = this.foe(role);
    const immune = firers.every(f => f.nation === 'Finland' || (f.nation === 'Britain' && f.quality !== 'green'));
    const out = resolveFire({ factors: pv.factors, range: 'normal', leaderDrm: pv.leaderDrm, directed: pv.directed, tem: pv.tem, immuneToCowering: immune }, this.rng);
    const defenders = this.at(target, foeRole).filter(isPersonnel);
    const raw = applyIftResult(out.result, defenders.map(d => ({ id: d.id, morale: d.morale, broken: d.broken })));
    const cas = { eliminated: raw.eliminated as number[], broken: raw.broken as number[] };
    const newlyBroken: Unit[] = [];
    for (const id of cas.eliminated) this.kill(this.units.find(u => u.id === id)!);
    for (const id of cas.broken) { const u = this.units.find(x => x.id === id)!; u.broken = true; newlyBroken.push(u); }
    // flags
    for (const f of firers) {
      if (f.mg) { f.fired = true; f.rofReady = out.dice.colored <= f.rof && out.dice.total !== 12; if (out.dice.total === 12) { f.brokenDown = true; this.say(`${f.label} breaks down (natural 12).`); } }
      else f.fired = true;
    }
    const res = out.result.kind === 'kia' ? 'KIA' : out.result.kind === 'morale' ? `${out.result.value}${out.result.elr ? '*' : ''}` : 'no effect';
    let txt = `${label}: ${this.name(firers[0].hex!)}${firers.length > 1 ? '+' : ''} → ${this.name(target)} [${pv.factors} FP${out.cowered ? ', cowered' : ''}${pv.leaderDrm ? `, leader ${pv.leaderDrm}` : ''}, TEM ${pv.tem >= 0 ? '+' : ''}${pv.tem}] DR ${out.dice.total} (mod ${out.modifiedDr}) = ${res}`;
    if (cas.eliminated.length) txt += `; eliminated: ${cas.eliminated.map(i => this.units.find(u => u.id === i)!.label).join(', ')}`;
    if (cas.broken.length) txt += `; broken: ${cas.broken.map(i => this.units.find(u => u.id === i)!.label).join(', ')}`;
    this.say(txt);
    if (out.result.elr) this.elr(foeRole, target);
    // support weapons are lost with their last squad
    if (!this.at(target, foeRole).some(u => u.mmc)) for (const u of this.at(target, foeRole).filter(x => x.kind === 'sw')) this.kill(u);
    for (const u of newlyBroken) if (!u.dead && u.hex) this.rout(u, role);
    return txt;
  }
  private elr(role: Role, key: string) {
    const units = this.at(key, role).filter(isPersonnel); if (!units.length) return;
    const nation = units[0].nation, elr = this.opts.elr[role] ?? 8, dr = this.rng.dr().total, eff = elrCheck(dr, engineNation(nation), elr);
    if (eff.type === 'surrenderAll') { for (const u of units) this.kill(u); this.say(`ELR check DR ${dr}: everyone in ${this.name(key)} surrenders.`); }
    else if (eff.type === 'surrenderOne') { const v = units[Math.floor(this.rng.next() * units.length)]; this.say(`ELR check DR ${dr}: ${v.label} surrenders.`); this.kill(v); }
    else if (eff.type === 'none') this.say(`ELR check DR ${dr} vs ELR ${elr}: passed.`);
    else this.say(`ELR check DR ${dr} vs ELR ${elr}: FAILED (${eff.type}) - quality reduction / berserk is not simulated yet.`);
  }

  // ---------- rout ----------
  private rout(u: Unit, attackerRole: Role) {
    const here = u.hex!, t = this.map.hex(here)!;
    const adjEnemy = this.map.neighbors(here).some(n => this.at(n, attackerRole).length > 0);
    if (!isOpen(t.terrain) && !adjEnemy) return;
    const foeUnits = this.live(attackerRole).filter(x => !x.broken && isPersonnel(x));
    const dEnemy = (k: string) => foeUnits.reduce((m, e) => Math.min(m, this.map.range(k, e.hex!)), 99);
    const exposed = (k: string) => isOpen(this.map.hex(k)!.terrain) && this.exposedTo(attackerRole, k).length > 0;
    const search = (allowExposed: boolean) => {
      const best = new Map<string, number>([[here, 0]]); const queue = [here]; const found: { k: string; c: number }[] = [];
      while (queue.length) {
        queue.sort((x, y) => best.get(x)! - best.get(y)!); const cur = queue.shift()!; const c0 = best.get(cur)!;
        if (cur !== here && !isOpen(this.map.hex(cur)!.terrain)) { found.push({ k: cur, c: c0 }); continue; }   // stops at first cover
        for (const n of this.map.neighbors(cur)) {
          const h = this.map.hex(n)!; const cost = moveCost(h.terrain, false); if (cost === null) continue;
          const c = c0 + (cost === 'all' ? 1 : cost); if (c > 4) continue;
          if (this.at(n, attackerRole).length || dEnemy(n) < dEnemy(cur) || (!allowExposed && exposed(n))) continue;
          if (!best.has(n) || best.get(n)! > c) { best.set(n, c); queue.push(n); }
        }
      }
      return { best, found };
    };
    let { best, found } = search(false), seenInOpen = false;
    if (!found.length) { const r = search(true); best = r.best; found = r.found; seenInOpen = true; }   // no safe route: any route crosses ground in view of the enemy
    let dest: string | null;
    if (found.length) dest = found.sort((x, y) => x.c - y.c || dEnemy(y.k) - dEnemy(x.k) || (x.k < y.k ? -1 : 1))[0].k;
    else {
      const cover = this.map.keys().filter(k => !isOpen(this.map.hex(k)!.terrain));
      const toCover = (k: string) => cover.reduce((m, c) => Math.min(m, this.map.range(k, c)), 99);
      let bestK = here, bestD = toCover(here);
      for (const k of best.keys()) if (toCover(k) < bestD) { bestD = toCover(k); bestK = k; }
      dest = bestK;
    }
    if (dest && dest !== here) {
      if (seenInOpen && best.get(dest)! > 0 && (found.length || exposed(dest))) {
        this.say(`${u.label} routs from ${this.name(here)} but must cross open ground in view of the enemy and is eliminated.`); this.kill(u); return;
      }
      u.hex = dest; this.say(`${u.label} routs from ${this.name(here)} to ${this.name(dest)}.`);
      if (isOpen(this.map.hex(dest)!.terrain) && this.exposedTo(attackerRole, dest).length) { this.say(`${u.label} is eliminated while routing in the open.`); this.kill(u); }
    } else this.say(`${u.label} cannot find cover and stays put in ${this.name(here)}.`);
  }

  // ---------- defensive fire ----------
  defensiveFire() {
    const d = this.foe(this.active);
    for (const u of this.live(d)) u.fired = false, u.rofReady = false;
    const hexes = [...new Set(this.live(d).filter(u => u.mmc && !u.broken).map(u => u.hex!))].sort();
    for (const h of hexes) {
      let guard = 0;
      while (guard++ < 6) {
        const mine = this.at(h, d); if (!mine.some(u => u.mmc && !u.broken)) break;
        const cands = this.live(this.active).filter(e => (e.mmc || e.kind === 'sw') && this.map.range(h, e.hex!) <= 3 && this.map.los(h, e.hex!)).map(e => e.hex!);
        const uniq = [...new Set(cands)]; if (!uniq.length) break;
        const dist = (k: string) => this.map.range(h, k), cnt = (k: string) => this.at(k, this.active).length;
        uniq.sort((a, b) => dist(a) - dist(b) || cnt(b) - cnt(a)); let tied = uniq.filter(k => dist(k) === dist(uniq[0]) && cnt(k) === cnt(uniq[0]));
        const target = tied[Math.floor(this.rng.next() * tied.length)];
        const firers = this.firersFor(d, target).filter(u => u.hex === h); if (!firers.length) break;
        this.attack(d, firers, target, 'Defensive fire');
        if (!this.at(h, d).some(u => u.mg && u.rofReady)) break;
        // MG rate of fire: only the MGs that rolled low fire again
        for (const u of this.at(h, d)) if (!u.mg) u.fired = true;
      }
    }
  }

  // ---------- close combat ----------
  ccAdvance(ids: number[], to: string): Result {
    if (this.phase !== 'cc') return no('Not the close combat phase.');
    const group = ids.map(i => this.units.find(u => u.id === i)!).filter(Boolean);
    const bad = this.groupProblem(group, 'cc'); if (bad) return no(bad);
    const from = group[0].hex!;
    if (!this.map.neighbors(from).includes(to)) return no('Advance only one hex, into an adjacent hex.');
    const t = this.map.hex(to)!; if (moveCost(t.terrain, false) === null) return no('That terrain cannot be entered.');
    const enemyThere = this.at(to, this.foe(this.active)).length > 0;
    if (!enemyThere && isOpen(t.terrain) && this.exposedTo(this.foe(this.active), to).length) return no('Cannot advance into an open hex within normal range of unbroken enemy squads/MGs.');
    const sp = stackProblem(this.at(to, this.active), group); if (sp) return no(sp);
    for (const u of group) { u.hex = to; u.advanced = true; }
    return ok(`Advanced into ${t.name}${enemyThere ? ' (enemy hex: close combat)' : ''}.`);
  }
  contestedHexes() { return [...new Set(this.live().map(u => u.hex!))].filter(k => this.at(k, this.roles[0]).some(isPersonnel) && this.at(k, this.roles[1]).some(isPersonnel)).sort(); }
  resolveCloseCombat(): Result {
    const hexes = this.contestedHexes(); if (!hexes.length) return ok('No close combat.');
    for (const k of hexes) {
      const a = this.active, d = this.foe(a);
      const strength = (r: Role) => {
        const us = this.at(k, r); let f = 0;
        for (const u of us) { if (u.broken) continue; if (u.mmc) f += u.fp; else if (u.smc) f += 1; else if (u.mg && u.label === 'LMG' && !u.brokenDown) f += u.fp; }
        const lead = us.filter(x => x.smc && !x.broken); return { f, drm: lead.length ? Math.min(...lead.map(l => l.drm)) : 0, unbroken: us.some(x => !x.broken && isPersonnel(x)) };
      };
      const A = strength(a), D = strength(d);
      // broken units cannot fight; they die if the enemy still has unbroken troops there
      if (!A.unbroken && D.unbroken) { for (const u of this.at(k, a)) this.kill(u); this.say(`Close combat ${this.name(k)}: broken ${a} units are eliminated.`); continue; }
      if (!D.unbroken && A.unbroken) { for (const u of this.at(k, d)) this.kill(u); this.say(`Close combat ${this.name(k)}: broken ${d} units are eliminated.`); continue; }
      const r = resolveCloseCombat({ factors: A.f, leaderDrm: A.drm }, { factors: D.f, leaderDrm: D.drm }, this.rng);
      this.say(`Close combat ${this.name(k)}: ${a} ${A.f} v ${d} ${D.f}; ${a} at ${r.attacker.odds} rolls ${r.attacker.dice.total}${A.drm ? `${A.drm}` : ''} (kills on ${r.attacker.killMax} or less)${r.defenderEliminated ? ' - KIA' : ''}; ${d} at ${r.defender.odds} rolls ${r.defender.dice.total}${D.drm ? `${D.drm}` : ''}${r.attackerEliminated ? ' - KIA' : ''}.`);
      if (r.defenderEliminated) for (const u of this.at(k, d)) this.kill(u);
      if (r.attackerEliminated) for (const u of this.at(k, a)) this.kill(u);
      if (!r.defenderEliminated && !r.attackerEliminated) this.say(`Units in ${this.name(k)} remain locked in melee.`);
    }
    return ok('Close combat resolved.');
  }
}
