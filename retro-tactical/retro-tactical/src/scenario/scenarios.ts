/**
 * The 15 scenarios of Retro 6th ed. (R-A .. R-O), transcribed from the rulebook (c) Minden Games.
 * Personal-use data: do not publish without the publisher's permission.
 */
import { Scenario, SideOption, ZoneRule, Zone, Nation } from './types.js';

const Q: ZoneRule = { k: 'letterNot', letters: ['Q'] };
const own: ZoneRule = { k: 'ownHalf' };
const opt = (nation: Nation, force: string, elr: number, san: number, setup: string, extra: Partial<SideOption> = {}): SideOption => ({ nation, force, elr, san, setup, ...extra });

export const SCENARIOS: Scenario[] = [
{ id: 'R-A', name: 'Counterattack', roles: ['attacker', 'defender'],
  boards: { count: 1, defaultBoard: 2, text: 'Agree on a board containing buildings (default board 2). Agree which half (A-P or R-GG) is the defender\'s; else random. Only full hexes in play.' },
  length: { turns: 6, text: 'Six turns. Germans set up first, Russians move first.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'Players secretly bid to be defender: the bid is the minimum number of buildings on the defender\'s half he must control at game end. High bid is defender (tie: random). Defender wins if he meets his bid; otherwise the attacker wins. Last to solely occupy a building controls it.',
  bid: { plays: 'defender', winner: 'high', what: 'buildings the defender will hold' },
  options: {
    defender: [opt('Germany', '4-6-7 x10; LMG x3; MMG; HMG; L 9-1 8-1 8-0 8-0', 9, 4, 'In or adjacent to building hexes on own half; none in row Q.', { zone: [[own, Q, { k: 'building', adj: true }]] })],
    attacker: [
      opt('USSR', '4-4-7 x16; 6-2-8 x12; LMG x3; MMG x2; HMG; FT x2; DC x4; L 8-1 8-0 7-0', 8, 3, 'Anywhere on own half and/or in unoccupied buildings on the defender\'s half; none in row Q.', { zone: [[own, Q], [{ k: 'enemyHalf' }, Q, { k: 'building' }]] }),
      opt('USA', '6-6-6 x13; 7-4-7 x8; MMG x3; HMG x2; FT; DC x2; L 9-1 8-1 8-0 7-0', 8, 3, 'As Russians.', { label: 'Americans', zone: [[own, Q], [{ k: 'enemyHalf' }, Q, { k: 'building' }]] }),
      opt('Britain', '4-5-7 x14; 6-3-8 x8; LMG x4; MMG; HMG x2; DC x4; L 9-1 8-1 8-0 8-0', 9, 3, 'As Russians.', { label: 'British', zone: [[own, Q], [{ k: 'enemyHalf' }, Q, { k: 'building' }]] })] },
  balance: ['Defender: add a 9-2 leader.', 'Attacker: add a 9-1 leader.'] },

{ id: 'R-B', name: 'Escape', roles: ['attacker', 'defender'],
  boards: { count: 1, text: 'Agree on one board (else roll a die). Choose which short side is the Exit Edge; the other is the Entry Edge.' },
  length: { turns: 9, text: 'Nine turns. Germans set up first, Russians move first.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'Russians win if they exit the bidded number of squads (or more) off the Exit Edge by game end, or eliminate all German squads. Germans win otherwise. High bid plays the Russians.',
  bid: { plays: 'attacker', winner: 'high', what: 'Russian squads exited' },
  options: {
    defender: [opt('Germany', '4-6-7 x7; 4-6-8 x2; LMG x2; MMG; L 9-1 8-1 8-0', 10, 4, 'Up to five counters anywhere on the Exit Edge half; all others within four hexes of the Exit Edge.', { zone: [[{ k: 'edge', edge: 'exit', max: 4 }], [{ k: 'edge', edge: 'exit', max: 15 }]] })],
    attacker: [
      opt('USSR', '4-4-7 x16; 5-2-7 x3; LMG x2; MMG; L 8-1 8-0', 7, 3, 'Within eight hexes of the Entry Edge.', { zone: [[{ k: 'edge', edge: 'entry', max: 8 }]] }),
      opt('France', '4-5-7 x16; LMG x2; MMG; HMG; L 9-1 8-0', 7, 3, 'As Russians.', { label: 'French', zone: [[{ k: 'edge', edge: 'entry', max: 8 }]] }),
      opt('Britain', '4-5-7 x13; LMG x2; HMG; L 8-1 8-0 8-0', 8, 3, 'As Russians.', { label: 'British', zone: [[{ k: 'edge', edge: 'entry', max: 8 }]] })] },
  balance: ['Defender: change one 8-0 leader to 8-1.', 'Attacker: extend game length to ten turns.'] },

{ id: 'R-C', name: 'Patrols', roles: ['axis', 'allies'],
  boards: { count: 1, defaultBoard: 4, text: 'Agree on a board (default 4). Randomly assign halves before choosing objectives.' },
  length: { turns: 7, text: 'Seven turns. Axis sets up and moves first.' }, order: 'Axis sets up and moves first.',
  victory: 'Each player secretly writes one of four Objectives; achieving yours wins; if both or neither achieve theirs, draw. (1) Own half free of enemy squads and at least one own squad in the enemy half. (2) Eliminate at least twice as many enemy squads as you lose. (3) Exit one or more squads off the far edge of the enemy half. (4) Have twice as many squads in the enemy half as the enemy has in yours.',
  options: {
    axis: [opt('Germany', '4-6-7 x8; LMG; L 9-2 8-1', 10, 3, 'Own half, not in rows P, Q, R.', { zone: [[own, { k: 'letterNot', letters: ['P', 'Q', 'R'] }]] }),
      opt('Italy', '3-4-7 x14; LMG x3; L 8-1 7-0', 6, 3, 'As Germans.', { label: 'Italians', zone: [[own, { k: 'letterNot', letters: ['P', 'Q', 'R'] }]] }),
      opt('Finland', '6-4-8 x6; LMG; L 9-0 8-0', 9, 3, 'As Germans.', { label: 'Finns', zone: [[own, { k: 'letterNot', letters: ['P', 'Q', 'R'] }]] })],
    allies: [opt('France', '4-5-7 x10; LMG x2; L 8-1 8-0', 7, 3, 'Own half, not in rows P, Q, R.', { zone: [[own, { k: 'letterNot', letters: ['P', 'Q', 'R'] }]] }),
      opt('USA', '6-6-6 x7; MMG; L 8-0 7-0', 8, 3, 'As French.', { label: 'Americans', zone: [[own, { k: 'letterNot', letters: ['P', 'Q', 'R'] }]] }),
      opt('Britain', '4-5-7 x8; LMG; L 9-1 8-0', 9, 3, 'As French.', { label: 'British', zone: [[own, { k: 'letterNot', letters: ['P', 'Q', 'R'] }]] }),
      opt('USSR', '4-4-7 x12; LMG x2; L 8-0 7-0', 8, 3, 'As French.', { label: 'Russians', zone: [[own, { k: 'letterNot', letters: ['P', 'Q', 'R'] }]] })] },
  balance: ['A player with Objective 3 may extend the game two turns (announce on any turn).'],
  variations: ['Use an all-desert board (no Finns).', 'Use Conscript/Green squads: double the squads and add two leaders (8-0, 7-0).'] },

{ id: 'R-D', name: 'Jungle Advance', roles: ['attacker', 'defender'],
  boards: { count: 1, text: 'Any board with predominately jungle terrain.' },
  length: { text: 'Six turns, then roll: end of T6: 1 ends; T7: 1-2 ends; T8+: 1-3 ends.' }, order: 'Japanese set up and move first.',
  victory: 'Japanese win by eliminating over half the enemy squads, or if no enemy squad is within seven hexes of row Q at game end. British win otherwise. Bid the number of Japanese 1st line squads (4-4-7); low bid plays the Japanese. Defender chooses his half.',
  bid: { plays: 'attacker', winner: 'low', what: 'Japanese 4-4-7 squads' },
  options: {
    defender: [opt('Britain', '4-5-8 x3; 4-4-7 x6; 4-3-6 x4; LMG x3; L 9-1 8-1 8-0; Bunker x2', 8, 5, 'Within seven hexes of row Q on own side.', { zone: [[own, { k: 'letterNear', letter: 'Q', max: 7 }]] }),
      opt('USA', '4-4-7 x4; 3-3-6 x17; MMG x2; L 8-1 8-0 7-0; Bunker x2', 7, 5, 'As British.', { label: 'US Army', zone: [[own, { k: 'letterNear', letter: 'Q', max: 7 }]] }),
      opt('USMC', '6-6-8 x2; 5-5-8 x6; MMG; L 8-1 8-1 8-0', 9, 5, 'As British.', { label: 'US Marines', zone: [[own, { k: 'letterNear', letter: 'Q', max: 7 }]] }),
      opt('China', '3-3-7 x8; 3-3-6 x20; LMG x3; L 9-1 8-1 8-0; Bunker x2', 6, 5, 'As British.', { label: 'Chinese', zone: [[own, { k: 'letterNear', letter: 'Q', max: 7 }]] })],
    attacker: [opt('Japan', '4-4-7 x?; LMG x4; L 10-1 9-1 9-0 8-0', 10, 3, 'Own side, not closer than two hexes to row Q.', { zone: [[own, { k: 'letterFar', letter: 'Q', min: 2 }]] })] },
  balance: ['Defender: add two more Bunkers.', 'Attacker: the end-of-turn-six roll is assumed to be a 6 (play continues into turn seven).'] },

{ id: 'R-E', name: 'Armor Advance', roles: ['attacker', 'defender'],
  boards: { count: 1, text: 'A board with buildings. Agree the defender\'s half; else the half with most buildings.' },
  length: { turns: 7, text: 'Seven turns.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'Defender secretly writes one building hex on his half in rows H-P (or R-Z). Defender wins if it is occupied by a friendly SMC/MMC at game end; otherwise the attacker wins. Low bid (attacking "?" squads) plays the attacker.',
  bid: { plays: 'attacker', winner: 'low', what: 'attacking assault-engineer squads' },
  options: {
    defender: [opt('USA', '6-6-7 x3; 6-6-6 x9; L 9-1 8-1 8-0; MMG; HMG; BAZ x2; G:M1 40mm AA Gun; Bunker; Wire x5', 8, 5, 'Own half, outside row Q.', { zone: [[own, Q]] }),
      opt('Britain', '6-4-8 x3; 4-5-7 x10; L 9-1 8-1 8-0; LMG x2; MMG; HMG; PIAT x2; G:QQF 17-pounder', 9, 5, 'Own half, outside row Q.', { label: 'British', zone: [[own, Q]] }),
      opt('France', '4-5-8 x3; 4-5-7 x13; L 9-1 8-0 7-0; LMG x2; MMG; HMG; G:Canon de 75 mle 1897', 8, 5, 'Own half, outside row Q.', { label: 'French', zone: [[own, Q]] }),
      opt('USSR', '6-2-8 x3; 4-4-7 x15; L 8-1 8-0 7-0; LMG x2; MMG; ATR x2; G:57mm PTP obr. 43', 8, 5, 'Own half, outside row Q.', { label: 'Russians', zone: [[own, Q]] })],
    attacker: [opt('Germany', '8-3-8[AE] x?; 6-5-8 x3; L 9-1 8-1 8-0; LMG x2; MMG; FT x2; DC x4; V:PzKpfw IIIL', 9, 3, 'Own half, not within four rows of row Q.', { zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] }),
      opt('Italy', '4-4-7 x?; 3-4-7 x7; L 9-1 8-0 8-0; LMG x3; MMG; V:Semovente M42 da 75/18 x2', 7, 3, 'As Germans.', { label: 'Italians', zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] }),
      opt('Japan', '4-4-8[AE] x?; 4-4-7 x5; L 10-1 9-0 8-0; LMG x3; MMG; FT x2; DC x4; V:Type 94 Light Armored Vehicle x3', 10, 3, 'As Germans.', { label: 'Japanese', zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] })] },
  balance: ['Attacker: defender must reveal his chosen building hex at the start of turn 3.', 'Defender: add a .50 cal MG.'] },

{ id: 'R-F', name: 'Desert Swirl', roles: ['attacker', 'defender'],
  boards: { count: 1, text: 'A predominantly desert board (else any board, all hexes desert).' },
  length: { text: 'Variable: players bid the number of turns they would play as attacker.' }, order: 'Defender sets up first, anywhere; attacker enters from one edge of his choice and moves first.',
  victory: 'Attacker wins by (1) eliminating all defending squads, or (2) exiting 8+ squads/vehicles off the edge opposite entry (edges C and F count double) AND having fewer squads eliminated than the defender. Defender wins otherwise. Low bid (turns) plays the attacker.',
  bid: { plays: 'attacker', winner: 'low', what: 'game turns' },
  options: {
    defender: [opt('Italy', '3-4-7 x9; LMG x2; L 8-0 7-0; G:Cannone da 47/32; V:Lancia 1ZM armored car; Wire x5', 6, 3, 'Anywhere on the board.'),
      opt('Germany', '4-6-7 x6; LMG x3; MMG; L 9-1 8-1 8-0; G:3.7cm PaK 35/36; V:PSW 222 armored car; Wire x4', 9, 3, 'Anywhere on the board.', { label: 'Germans' })],
    attacker: [opt('Britain', '4-5-7 x10; LMG x3; L 8-1 8-1 8-0; V:Stuart I; V:Crusader I; V:Marmon-Herrington II ME armored car x2', 9, 2, 'Enters from any one board edge (A-F) on turn 1.', { offboard: true })] },
  balance: ['Defender: attacker must enter on edge C or F.', 'Attacker: sides A, F, E are opposite C; B, C, D are opposite F.'] },

{ id: 'R-G', name: 'Last Stand', roles: ['attacker', 'defender'],
  boards: { count: 3, text: 'Any three boards, aligned long side to long side (else coin flip: winner picks boards, other aligns).' },
  length: { text: 'Variable: bid on number of turns.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'If at the end of the bidded turns the defender has at least six squads left, he wins. Unbroken squad in a Bunker = 3 squads; broken in Bunker = 1.5; unbroken elsewhere = 1; broken elsewhere = 0.5. SMC and crews do not count. Low bid plays the attacker.',
  bid: { plays: 'attacker', winner: 'low', what: 'game turns' },
  options: {
    defender: [opt('Japan', '4-4-8 x9; 4-4-7 x7; 3-4-7 x5; L 10-1 9-1 9-1 8-0; LMG x3; MMG; Bunker x3', 10, 6, 'Anywhere on the middle board.', { zone: [[{ k: 'board', which: 'middle' }]] }),
      opt('Italy', '4-4-7 x8; 3-4-7 x16; 3-4-6 x8; L 9-1 9-1 9-0 8-0; LMG x6; MMG x2; Bunker x3', 6, 3, 'Anywhere on the middle board.', { label: 'Italians', zone: [[{ k: 'board', which: 'middle' }]] }),
      opt('Germany', '4-6-8 x10; 4-6-7 x12; 4-4-7 x5; L 10-2 9-2 9-1 9-0 8-1 8-0; LMG x2; MMG x2; Bunker x3', 9, 4, 'Anywhere on the middle board.', { label: 'Germans', zone: [[{ k: 'board', which: 'middle' }]] })],
    attacker: [opt('USMC', '7-6-8 x9; 6-6-8 x12; 5-5-8 x17; L 10-1 9-2 9-2 9-1 9-0 8-1 8-1 8-0; MMG x4; FT x5; DC x3', 8, 2, 'On either/both outside boards within five hexes of the far (outer) edge; no more than 2/3 of squads on one board.', { zone: [[{ k: 'board', which: 0 }, { k: 'edge', edge: 'outer', board: 0, max: 5 }], [{ k: 'board', which: 2 }, { k: 'edge', edge: 'outer', board: 2, max: 5 }]] }),
      opt('Britain', '6-4-8 x8; 4-5-8 x22; 4-5-7 x15; L 9-2 9-2 9-1 9-1 9-1 9-0 8-1 8-0; LMG x8; DC x5', 9, 2, 'As Marines.', { label: 'British', zone: [[{ k: 'board', which: 0 }, { k: 'edge', edge: 'outer', board: 0, max: 5 }], [{ k: 'board', which: 2 }, { k: 'edge', edge: 'outer', board: 2, max: 5 }]] })] },
  balance: ['Defender: add one Bunker and two MMG.'] },

{ id: 'R-H', name: 'Urban Assault', roles: ['attacker', 'defender'],
  boards: { count: 2, text: 'Two urban boards with many buildings, aligned long sides together (default: printed numbers to the north).' },
  length: { turns: 12, text: 'Twelve turns.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'Players bid how many building hexes, as attacker, they can control at game end. High bid plays the attacker; attacker wins if he controls the bid number or more. Last to solely occupy a building controls it.',
  bid: { plays: 'attacker', winner: 'high', what: 'building hexes controlled' },
  options: {
    defender: [opt('USSR', '5-2-7 x4; 4-5-8 x5; 4-4-7 x16; L 9-1 9-0 8-1 8-0; LMG x4', 8, 5, 'Anywhere on the defender\'s board, and/or on the other board within five hexes of the boards\' joining edge.', { zone: [[{ k: 'board', which: 'own' }], [{ k: 'board', which: 'enemy' }, { k: 'edge', edge: 'seam', board: 'enemy', max: 5 }]] }),
      opt('France', '4-5-8 x3; 4-5-7 x14; 4-3-7 x6; L 9-1 8-1 8-0 7-0; LMG x2; MMG', 8, 5, 'As Russians.', { label: 'French', zone: [[{ k: 'board', which: 'own' }], [{ k: 'board', which: 'enemy' }, { k: 'edge', edge: 'seam', board: 'enemy', max: 5 }]] }),
      opt('AlliedMinor', '4-5-7 x11; 4-3-7 x13; L 8-1 8-0 8-0 7-0; LMG x2; MMG', 7, 3, 'As Russians.', { label: 'Allied Minor', zone: [[{ k: 'board', which: 'own' }], [{ k: 'board', which: 'enemy' }, { k: 'edge', edge: 'seam', board: 'enemy', max: 5 }]] })],
    attacker: [opt('Germany', '8-3-8 x6; 6-5-8 x5; 4-6-8 x12; L 10-1 9-2 9-1 9-0 8-1 8-0; LMG x5; FT x2', 9, 4, 'Own board, within three hexes of its outer edge.', { zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'outer', board: 'own', max: 3 }]] })] },
  balance: ['Defender: sets up second.'] },

{ id: 'R-I', name: 'Overwhelm and Devastate', roles: ['attacker', 'defender'],
  boards: { count: 2, text: 'Two boards with several building hexes each, long sides together. Decide which is the defender\'s.' },
  length: { text: 'Variable: bid on number of turns.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'Attacker must occupy (or be last to occupy) over half the building hexes on the defender\'s board at game end; hexes with Fire markers do not count. Low bid (turns) plays the attacker.',
  bid: { plays: 'attacker', winner: 'low', what: 'game turns' },
  options: {
    defender: [opt('USSR', '6-2-8 x5; 4-4-7 x7; 5-2-7 x6; L 9-1 8-1 7-0 7-0; LMG x2; MMG; Mines 45', 9, 5, 'Anywhere on the defender\'s board.', { zone: [[{ k: 'board', which: 'own' }]] })],
    attacker: [opt('Germany', '8-3-8[AE] x9; 4-6-7 x7; L 9-1 8-1 8-1 8-0 7-0; LMG x2; MMG x2; FT x2; DC x3', 10, 2, 'Attacker\'s board, at least five hexes from the defender\'s board.', { zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 6 }]] }),
      opt('Finland', '8-3-8 x13; 6-4-8 x10; L 10-0 9-1 9-1 8-0 8-0 8-0; LMG x3; MMG x2', 10, 5, 'As Germans.', { label: 'Finns', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 6 }]] }),
      opt('AxisMinor', '4-4-7 x23; 3-4-7 x14; 3-3-6 x9; L 9-1 8-1 8-1 8-0 8-0 7-0 7-0; LMG x3; MMG x3', 6, 2, 'As Germans.', { label: 'Axis Minor', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 6 }]] })] },
  balance: ['Defender: may place two Fire markers during set up in non-building fire-susceptible hexes.', 'Attacker: a building with a Fire marker created by an FT attack counts as controlled by the attacker.'] },

{ id: 'R-J', name: 'Strike from the Sky', roles: ['attacker', 'defender'],
  boards: { count: 3, text: 'Any three boards with buildings, long sides together.' },
  length: { turns: 7, text: 'Seven turns.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'Attacker designates eight building hexes (2+ per map, 4+ hexes apart). Defender secretly picks four as victory hexes. Attacker secretly picks three drop hexes. If the attacker holds all four victory hexes he wins; three = draw; fewer = defender wins.',
  bid: { plays: 'attacker', winner: 'high', what: 'victory hexes (max 8)' },
  options: {
    defender: [opt('Germany', '4-4-7 x12; 4-3-6 x5; L 8-1 8-0 7-0; LMG x2', 8, 5, 'Anywhere on any board.'),
      opt('Britain', '4-5-7 x4; 4-4-7 x11; L 8-1 8-0 8-0 7-0; LMG x3', 8, 5, 'Anywhere on any board.', { label: 'British' })],
    attacker: [opt('USA', '7-4-7 x14; L 9-1 8-1 8-1 8-0 7-0; Plane x3', 9, 2, 'All attackers paratroop-drop (see Paratroop Drops rule).', { offboard: true }),
      opt('Britain', '6-4-8 x14; L 9-1 8-1 8-1 8-0 8-0; LMG x2; Plane x3', 10, 2, 'Paratroop drop.', { label: 'British', offboard: true }),
      opt('Germany', '8-3-8 x13; L 9-1 9-1 8-1 8-0 8-0; LMG x4; Plane x4', 10, 2, 'Paratroop drop.', { label: 'Germans', offboard: true })] },
  balance: ['Play-balance bid replaces the victory-hex count: if the attacker holds the bid number of victory hexes or more he wins.'] },

{ id: 'R-K', name: 'Wilderness Clash', roles: ['axis', 'allies'],
  boards: { count: 2, text: 'One player chooses two boards (buildings ignored) joined on long sides; the opponent picks which is his.' },
  length: { text: 'From end of turn 4: roll a die, 1 = game over (-1 drm from turn 6).' }, order: 'Coin flip for first move. Both sides set up simultaneously and secretly.',
  victory: 'Each side scores VP for each unbroken squad of his at least four hexes beyond the boundary line on the enemy board, and loses VP for each eliminated squad (VP = squad cost). Most VP wins.',
  options: {
    axis: [opt('Japan', 'points 117; L 10-1 9-0 8-0; LMG x2; MMG', 9, 5, 'Own board, not within four hexes of the boundary line.', { zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 5 }]] }),
      opt('Italy', 'points 126; L 8-0 7-0; LMG x3', 7, 3, 'As Japanese.', { label: 'Italians', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 5 }]] })],
    allies: [opt('China', 'points 135; L 8-0 7-0; LMG; MMG', 6, 4, 'Own board, not within four hexes of the boundary line.', { label: 'Chinese Nationalists', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 5 }]] }),
      opt('USA', 'points 114; L 8-1 8-1 7-0; MMG x2', 7, 4, 'As Chinese.', { label: 'Americans', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 5 }]] }),
      opt('Britain', 'points 116; L 9-1 8-0 8-0; LMG x3', 8, 5, 'As Chinese.', { label: 'British', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'seam', board: 'own', min: 5 }]] })] },
  balance: [], variations: ['Squads exited off the far end of the enemy map score double VP.'] },

{ id: 'R-L', name: 'Winter War', roles: ['axis', 'allies'],
  boards: { count: 2, text: 'Two boards, many woods, few buildings, long sides together.' },
  length: { turns: 8, text: 'Eight turns.' }, order: 'Coin toss: winner sets up first (choosing his board) and moves first.',
  victory: '2 VP per enemy squad eliminated (1 per half-squad, 0 leaders); 1 VP per friendly squad ending three or more full hexes onto the enemy board. Most VP wins; tie goes to the side that moved first.',
  options: {
    axis: [opt('Finland', '6-4-8 x15; LMG x3; L 9-2 8-1', 10, 3, 'Own board, within four hexes of its outer long edge.', { zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'outer', board: 'own', max: 4 }]] }),
      opt('Germany', '4-6-7 x20; LMG x3; L 9-2 8-1 8-0 7-0', 10, 3, 'As Finns.', { label: 'Germans', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'outer', board: 'own', max: 4 }]] })],
    allies: [opt('USSR', '4-5-8 x19; LMG x3; L 8-1 8-0', 7, 4, 'As Finns.', { label: 'Russians (4-5-8 x19)', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'outer', board: 'own', max: 4 }]] }),
      opt('USSR', '4-4-7 x26; LMG x3; L 8-1 8-0', 7, 4, 'As Finns.', { label: 'Russians (4-4-7 x26)', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'outer', board: 'own', max: 4 }]] })] },
  weather: 'Optional Snow rules, or roll before turn 1: 1-4 Snow, 5-6 none.',
  balance: ['Optional: on the second player\'s movement phase of the last turn, all movement allowances are halved.'], variations: ['The side moving first gets 3 VP per squad exiting the far edge of the enemy board.'] },

{ id: 'R-M', name: 'Escalating Assault', roles: ['attacker', 'defender'],
  boards: { count: 2, text: 'One player picks two boards with buildings; the other decides arrangement and which board is his.' },
  length: { turns: 6, text: 'Six turns.' }, order: 'Defender sets up first; attacker moves first.',
  victory: 'Defender secretly writes Victory Conditions A or B (revealed at start of turn 5). A: attacker exits 3+ squads off the long side of the defender\'s board. B: attacker holds every building on the defender\'s board, OR eliminates at least twice as many defending squads as he loses.',
  options: {
    defender: [opt('Britain', 'points 198; L 9-1 8-1 8-0 0-0; LMG x5', 9, 5, 'Any full hexes on his board.', { zone: [[{ k: 'board', which: 'own' }]] }),
      opt('USMC', 'points 191; L 9-2 9-1 8-1 8-0; MMG x2', 10, 3, 'As British.', { label: 'US Marines', zone: [[{ k: 'board', which: 'own' }]] })],
    attacker: [opt('Italy', 'points 212; L 9-1 8-1 7-0 7-0; LMG x6; MMG x2', 7, 3, 'His board, within three hexes of the outer long edge.', { zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'outer', board: 'own', max: 3 }]] }),
      opt('Japan', 'points 217; L 10-1 9-0 9-0 8-0; LMG x4; MMG', 10, 2, 'As Italians.', { label: 'Japanese', zone: [[{ k: 'board', which: 'own' }, { k: 'edge', edge: 'outer', board: 'own', max: 3 }]] })] },
  balance: [], variations: ['Bid for the number of building hexes for VC B; high bid is attacker.', 'Bid on squad points; low bid is attacker.', 'Defender reveals his victory conditions after the game.'] },

{ id: 'R-N', name: 'Blitzkrieg \'40', roles: ['attacker', 'defender'],
  boards: { count: 3, text: 'Any three boards with buildings, long sides together.' },
  length: { turns: 9, text: 'Nine turns.' }, order: 'Defender sets up first (middle board plus one side board of his choice); attacker moves first.',
  victory: 'Both choose Victory Condition A (most building hexes on the middle board) or B (most on the defender\'s second board). If they agree, it applies; otherwise C (middle + second board combined). Ties: A and B go to the defender; C is a draw.',
  options: {
    defender: [opt('France', '4-5-7 x14; 4-3-7 x7; L 9-1 8-0 7-0; LMG x2; MMG x2', 8, 4, 'Middle board and the side board of his choice.', { zone: [[{ k: 'board', which: 'middle' }], [{ k: 'board', which: 'sideOwn' }]] }),
      opt('Britain', '4-5-7 x12; 4-4-7 x7; L 8-1 8-0 8-0 7-0; LMG x3', 9, 3, 'As French.', { label: 'British', zone: [[{ k: 'board', which: 'middle' }], [{ k: 'board', which: 'sideOwn' }]] }),
      opt('AlliedMinor', '4-5-7 x12; 4-3-7 x9; L 8-1 8-0 7-0; LMG x2; MMG', 7, 2, 'As French.', { label: 'Allied Minor', zone: [[{ k: 'board', which: 'middle' }], [{ k: 'board', which: 'sideOwn' }]] })],
    attacker: [opt('Germany', '4-6-7 x15; 4-4-7 x4; L 9-2 9-1 8-1 7-0; LMG x5', 9, 2, 'The one board not chosen by the defender.', { zone: [[{ k: 'board', which: 'sideEnemy' }]] })] },
  balance: ['Defender: most numerous defending units are elite (4-5-8), not 1st line.', 'Attacker: most numerous attacking units are elite (4-6-8), not 1st line.'], variations: ['If the defender eliminates more attacking squads than he loses, his victory level goes up one.', 'Game lasts ten turns.'] },

{ id: 'R-O', name: 'Urban Struggle', roles: ['axis', 'allies'],
  boards: { count: 1, text: 'One player chooses a board with several buildings.' },
  length: { text: 'From end of turn 5: roll a die, 1-2 = over (+1 drm T5-6; none T7-8; -1 from T9).' }, order: 'Both set up simultaneously on own half; coin flip for first move.',
  victory: '2 VP per building hex occupied (or last occupied) by a side; 5 VP per squad exited off the far short edge of the enemy side. Most VP wins. Players secretly bid VP for choice of map half; the winner gives the bid amount to the opponent.',
  options: {
    axis: [opt('Germany', 'points 157; L 9-1 8-1 8-0 8-0 7-0; LMG x5; MMG', 9, 2, 'Own half, not within four hexes of the fold line.', { zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] }),
      opt('Italy', 'points 165; L 9-1 8-0 7-0; LMG x6', 7, 3, 'As Germans.', { label: 'Italians', zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] }),
      opt('AxisMinor', 'points 178; L 8-1 8-0 8-0 7-0; LMG x2; MMG x2', 6, 3, 'As Germans.', { label: 'Axis minors', zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] })],
    allies: [opt('USSR', 'points 169; L 8-1 8-0 7-0; LMG x2; MMG x3', 8, 5, 'Own half, not within four hexes of the fold line.', { label: 'Russians', zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] }),
      opt('USA', 'points 159; L 9-1 8-1 8-0 7-0; MMG x4', 7, 4, 'As Russians.', { label: 'Americans', zone: [[own, { k: 'letterFar', letter: 'Q', min: 5 }]] })] },
  balance: [], variations: ['VP only for occupying building hexes.', 'End-of-game rolls start on turn 8.', 'Double infantry points, leaders and MGs; fixed 12 turns.', 'Triple them and add a second map with buildings.'] },
];

export const scenarioById = (id: string) => SCENARIOS.find(s => s.id === id);
