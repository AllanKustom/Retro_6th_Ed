import { BoardData, BoardHex, hexRange } from '../import/boardMap.js';
import { Role, Scenario, SideOption, Zone, ZoneRule } from './types.js';

/** How the players chose to arrange the boards for this game. */
export interface Layout {
  boardCount: number;
  ownHalf: Partial<Record<Role, 'left' | 'right'>>;   // single board: left = rows A-P, right = rows R-GG
  ownBoard: Partial<Record<Role, number>>;            // two boards: index 0 (top) or 1 (bottom)
  exitEdge?: 'left' | 'right';                        // R-B
  sideOwn?: number;                                   // R-N: the side board (0 or 2) the defender also uses
}
const QCOL = 16, LAST = 32;
const other = (r: Role, roles: [Role, Role]) => roles[0] === r ? roles[1] : roles[0];

export const isFullHex = (b: BoardData, h: BoardHex) => {
  const H = (b.rowPitch ?? 64.5) * 10, y = h.cy - (h.boardIdx ?? 0) * H;
  return h.col >= 1 && h.col <= LAST - 1 && y > 2 && y < H - 2;
};
const rowFromTop = (b: BoardData, h: BoardHex) => {
  const rp = b.rowPitch ?? 64.5, y = h.cy - (h.boardIdx ?? 0) * rp * 10;
  return Math.min(10, Math.max(1, Math.ceil((y - 1) / rp)));
};
const isBuilding = (h: BoardHex) => h.terrainClass === 'woodenBuilding' || h.terrainClass === 'stoneBuilding';

export interface ZoneCtx { map: BoardData; layout: Layout; scenario: Scenario; role: Role; }

function resolveBoard(w: Extract<ZoneRule, { k: 'board' }>['which'], c: ZoneCtx): number | undefined {
  const { layout: l, role, scenario } = c, foe = other(role, scenario.roles);
  if (typeof w === 'number') return w;
  if (w === 'own') return l.ownBoard[role]; if (w === 'enemy') return l.ownBoard[foe];
  if (w === 'middle') return 1;
  if (w === 'sideOwn') return role === 'defender' ? l.sideOwn : (l.sideOwn === undefined ? undefined : (l.sideOwn === 0 ? 2 : 0));
  if (w === 'sideEnemy') return role === 'attacker' ? (l.sideOwn === undefined ? undefined : (l.sideOwn === 0 ? 2 : 0)) : l.sideOwn;
}

function check(rule: ZoneRule, h: BoardHex, c: ZoneCtx): string | null {
  const { map, layout: l, role, scenario } = c, foe = other(role, scenario.roles);
  switch (rule.k) {
    case 'ownHalf': case 'enemyHalf': {
      const mine = rule.k === 'ownHalf' ? l.ownHalf[role] : l.ownHalf[foe];
      if (!mine) return 'choose which half of the board each side owns first';
      return (mine === 'left' ? h.col < QCOL : h.col > QCOL) ? null : (rule.k === 'ownHalf' ? 'must be on your own half (not row Q)' : 'must be on the enemy half');
    }
    case 'letterNot': return rule.letters.some(x => h.col === x.charCodeAt(0) - 65) ? `not allowed in row ${rule.letters.join('/')}` : null;
    case 'letterNear': return Math.abs(h.col - (rule.letter.charCodeAt(0) - 65)) <= rule.max ? null : `must be within ${rule.max} hexes of row ${rule.letter}`;
    case 'letterFar': return Math.abs(h.col - (rule.letter.charCodeAt(0) - 65)) >= rule.min ? null : `must be at least ${rule.min} hexes from row ${rule.letter}`;
    case 'building': {
      if (isBuilding(h)) return null;
      if (rule.adj && map.hexes.some(n => n !== h && isBuilding(n) && hexRange(map, h, n) === 1)) return null;
      return rule.adj ? 'must be in or adjacent to a building hex' : 'must be in a building hex';
    }
    case 'board': {
      const idx = resolveBoard(rule.which, c);
      if (idx === undefined) return 'choose the board arrangement first';
      return h.boardIdx === idx ? null : 'wrong board for this side';
    }
    case 'edge': {
      let d: number;
      const n = l.boardCount;
      if (rule.edge === 'exit' || rule.edge === 'entry') {
        const ex = l.exitEdge; if (!ex) return 'choose the Exit Edge first';
        const left = (rule.edge === 'exit') === (ex === 'left'); d = left ? h.col : LAST - h.col;
      } else {
        const bi = typeof rule.board === 'number' ? rule.board : rule.board ? resolveBoard(rule.board, c) : h.boardIdx;
        if (bi === undefined) return 'choose the board arrangement first';
        if (h.boardIdx !== bi) return 'wrong board for this side';
        const top = rowFromTop(map, h), bottom = 11 - top;
        const seamIsBottom = bi < n / 2 - 0.5 || (n === 2 && bi === 0);
        d = rule.edge === 'seam' ? (seamIsBottom ? bottom : top) : (bi === 0 ? top : bottom);
      }
      if (rule.max !== undefined && d > rule.max) return `must be within ${rule.max} hexes of that edge`;
      if (rule.min !== undefined && d < rule.min) return `must be at least ${rule.min - 1} hexes from that edge`;
      return null;
    }
  }
}

/** null = allowed; otherwise a short reason. Zones are an OR of alternatives, each an AND of rules. */
export function placementProblem(c: ZoneCtx, h: BoardHex, opt: SideOption): string | null {
  if (!isFullHex(c.map, h)) return 'only full hexes are in play';
  if (opt.offboard) return 'this force does not set up on the map (it enters or drops during play)';
  const zone: Zone | undefined = opt.zone; if (!zone) return null;
  let first: string | null = null;
  for (const alt of zone) { let bad: string | null = null; for (const r of alt) { bad = check(r, h, c); if (bad) break; } if (!bad) return null; first ??= bad; }
  return first;
}
