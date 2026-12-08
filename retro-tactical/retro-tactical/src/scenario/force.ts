import { Force, PieceSpec } from './types.js';

const SW: Record<string, string> = { LMG: 'LMG', MMG: 'MMG', HMG: 'HMG', '.50': '.50 cal MG', FT: 'Flamethrower', DC: 'Demo Charge', ATR: 'Anti-Tank Rifle', BAZ: 'Bazooka', PZSK: 'Panzerschreck', PIAT: 'PIAT', PF: 'Panzerfaust' };
const FORT: Record<string, string> = { Bunker: 'Bunker', Wire: 'Wire' };

/**
 * Compact force notation, ';'-separated, mirroring the rulebook:
 *   "4-6-7 x10; 8-3-8[AE] x?; LMG x3; MMG; L 9-1 8-1 8-0; Bunker x2; Mines 45; Plane x3; V:PzKpfw IIIL; G:57mm PTP obr. 43; points 117"
 * x? = number decided by a bid/player.  L = leaders.  V: vehicle.  G: gun.
 */
export function parseForce(src: string): Force {
  const pieces: PieceSpec[] = []; let points: number | undefined;
  for (const raw of src.split(';')) {
    const t = raw.trim(); if (!t) continue;
    const q = /\s+x(\d+|\?)$/.exec(t); const qty = q ? (q[1] === '?' ? null : +q[1]) : 1; const body = q ? t.slice(0, q.index) : t;
    let m: RegExpExecArray | null;
    if ((m = /^points (\d+)$/.exec(t))) { points = +m[1]; continue; }
    if ((m = /^L ([\d\- ,]+)$/.exec(t))) { for (const l of m[1].split(/[ ,]+/).filter(Boolean)) pieces.push({ kind: 'leader', label: l, qty: 1 }); continue; }
    if ((m = /^(\d)-(\d)-(\d)(?:\[(\w+)\])?$/.exec(body))) { pieces.push({ kind: 'squad', label: `${m[1]}-${m[2]}-${m[3]}`, qty, tag: m[4] }); continue; }
    if ((m = /^Mines (\d+)$/.exec(t))) { pieces.push({ kind: 'mines', label: 'Mines', qty: +m[1] }); continue; }
    if (body === 'Plane') { pieces.push({ kind: 'plane', label: 'Plane', qty }); continue; }
    if (SW[body]) { pieces.push({ kind: 'sw', label: SW[body], qty }); continue; }
    if (FORT[body]) { pieces.push({ kind: 'fort', label: FORT[body], qty }); continue; }
    if (body.startsWith('V:')) { pieces.push({ kind: 'vehicle', label: body.slice(2).trim(), qty }); continue; }
    if (body.startsWith('G:')) { pieces.push({ kind: 'gun', label: body.slice(2).trim(), qty }); continue; }
    throw new Error(`Unrecognised force item: "${t}"`);
  }
  return { pieces, points };
}

export const countSquads = (f: Force) => f.pieces.filter(p => p.kind === 'squad').reduce((n, p) => n + (p.qty ?? 0), 0);
