import { SQUAD_COST } from './unitValues.js';
import { parseForce } from './force.js';

const ZONE_KINDS = new Set(['ownHalf', 'enemyHalf', 'letterNot', 'letterNear', 'letterFar', 'building', 'board', 'edge']);
/** Checks a scenario definition (e.g. loaded from a .json file). Returns human-readable problems; empty = OK. */
export function validateScenario(x: any): string[] {
  const e: string[] = [];
  if (!x || typeof x !== 'object') return ['not an object'];
  if (typeof x.id !== 'string' || !x.id) e.push('id is required');
  if (typeof x.name !== 'string' || !x.name) e.push('name is required');
  if (!Array.isArray(x.roles) || x.roles.length !== 2 || x.roles.some((r: unknown) => typeof r !== 'string')) { e.push('roles must be two names, e.g. ["attacker","defender"]'); return e; }
  if (!x.boards || ![1, 2, 3].includes(x.boards.count)) e.push('boards.count must be 1, 2 or 3');
  for (const k of ['length', 'victory', 'order']) if (x[k] === undefined) e.push(`${k} is required (text is fine)`);
  if (!Array.isArray(x.balance)) e.push('balance must be a list (can be empty)');
  for (const r of x.roles) {
    const opts = x.options?.[r];
    if (!Array.isArray(opts) || !opts.length) { e.push(`options.${r} needs at least one force`); continue; }
    opts.forEach((o: any, i: number) => {
      const w = `options.${r}[${i}]`;
      if (!(o.nation in SQUAD_COST)) e.push(`${w}.nation "${o.nation}" unknown (use ${Object.keys(SQUAD_COST).join(', ')})`);
      if (typeof o.elr !== 'number' || typeof o.san !== 'number') e.push(`${w} needs numeric elr and san`);
      if (typeof o.setup !== 'string') e.push(`${w}.setup text is required`);
      try { parseForce(String(o.force)); } catch (err) { e.push(`${w}.force: ${(err as Error).message}`); }
      for (const alt of o.zone ?? []) for (const rule of alt) if (!ZONE_KINDS.has(rule?.k)) e.push(`${w}.zone has unknown rule "${rule?.k}"`);
    });
  }
  return e;
}
