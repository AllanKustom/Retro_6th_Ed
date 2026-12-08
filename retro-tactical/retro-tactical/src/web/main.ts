import { readZip, isZip, ZipEntry } from '../import/zip.js';
import { parsePieceSlots } from '../import/vmodParse.js';
import { matchCounter, frontImage, Catalog } from '../import/catalog.js';
import { parseBoardMap, syntheticBoard, hexAt, hexRange, lineOfSight, colPitch, BoardData, BoardHex } from '../import/boardMap.js';
import { mergeBoards } from '../import/mergeBoards.js';
import { TEM } from '../engine/tables.js';
import { SCENARIOS } from '../scenario/scenarios.js';
import { validateScenario } from '../scenario/validate.js';
import { parseForce } from '../scenario/force.js';
import { SQUAD_COST, squadCost } from '../scenario/unitValues.js';
import { placementProblem, Layout } from '../scenario/layout.js';
import { Scenario, Role, Nation, PieceKind } from '../scenario/types.js';

interface LoadedBoard { id: string; data: BoardData; image: ImageBitmap; }
interface Piece { id: number; role: Role; nation: Nation; kind: PieceKind; label: string; tag?: string; hex: string | null; cost?: number; }

const loaded = new Map<string, LoadedBoard>();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('board'), ctx = canvas.getContext('2d')!;
const info = $('info'), side = $('side');
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// ---- state ----
const custom: Scenario[] = [];
const allScn = () => [...SCENARIOS, ...custom];
let scn: Scenario | null = null;
let choice: Partial<Record<Role, number>> = {};
let slots: string[] = [];                       // chosen board ids, top to bottom
let ui = { half: 'left' as 'left' | 'right', ownBoard: 1, exit: 'left' as 'left' | 'right', sideOwn: 0 };
let varCounts: Record<string, number> = {};
let map: BoardData | null = null, image: CanvasImageSource | null = null;
let pieces: Piece[] = [], nextId = 1, armed: Piece | null = null, setupRole: Role = 'defender';
let valid: Set<string> | null = null, ignoreZones = false, mode: 'setup' | 'inspect' = 'setup', showGrid = true;
let picks: BoardHex[] = [], hover: BoardHex | null = null, bidText = '', note = '';
const key = (h: BoardHex) => `${h.boardIdx ?? 0}:${h.name}`;

const COLORS: Record<Nation, string> = { Germany: '#7a7f87', USSR: '#a8452f', USA: '#5f8a3a', USMC: '#3f7a5c', Britain: '#b8a24a', France: '#4a72ad', Italy: '#8a9a5b', Japan: '#d1ad2b', Finland: '#9fb4c7', AxisMinor: '#8d7b68', AlliedMinor: '#5f8fa3', China: '#b07a52' };
const dark = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 140; };

// ---- counter art (from the player's own VASSAL modules) ----
const catalog: Catalog = { counters: [] };
const artFiles = new Map<string, ZipEntry>();
const art = new Map<string, { bmp: ImageBitmap; url: string }>();
const matchCache = new Map<string, string | null>();
let modulesLoaded: string[] = [];
function artName(p: Piece): string | null {
  const k = `${p.nation}|${p.kind}|${p.label}`; if (matchCache.has(k)) return matchCache.get(k)!;
  const m = matchCounter(catalog, p.nation, p.kind, p.label), f = m ? frontImage(m) ?? null : null; matchCache.set(k, f); return f;
}
async function ingestModule(z: Map<string, ZipEntry>, name: string) {
  const files = new Set<string>();
  for (const [k, e] of z) if (k.startsWith('images/')) { const f = k.slice(7); files.add(f); artFiles.set(f, e); }
  const xml = new TextDecoder().decode(await z.get('buildFile.xml')!.read());
  const found = parsePieceSlots(xml, files); catalog.counters.push(...found); matchCache.clear(); modulesLoaded.push(`${name} (${found.length} counters)`);
}
async function refreshArt() {
  const need = new Set<string>(); let hit = 0;
  for (const p of pieces) { const f = artName(p); if (f) { hit++; if (!art.has(f) && artFiles.has(f)) need.add(f); } }
  await Promise.all([...need].map(async f => { const bytes = await artFiles.get(f)!.read(); const blob = new Blob([bytes as BlobPart], { type: 'image/gif' }); art.set(f, { bmp: await createImageBitmap(blob), url: URL.createObjectURL(blob) }); }));
  render(); draw();
  if (catalog.counters.length && pieces.length) info.textContent = `Counter art found for ${hit} of ${pieces.length} pieces; the rest use generic counters (other nations need their own module/extension loaded).`;
}

// ---- loading files ----
async function ingest(bytes: Uint8Array, name = '') {
  const z = readZip(bytes);
  if (z.has('buildFile.xml')) { await ingestModule(z, name); return; }
  const mp = [...z.keys()].find(k => k.toLowerCase().endsWith('.map'));
  if (mp) {
    const id = mp.replace(/\.map$/i, ''), img = z.get(id + '.gif') ?? z.get(id + '.png'); if (!img) return;
    loaded.set(id, { id, data: await parseBoardMap(id, await z.get(mp)!.read()), image: await createImageBitmap(new Blob([await img.read() as BlobPart])) }); return;
  }
  const pic = [...z.keys()].find(k => /^bd\w+\.(gif|png)$/i.test(k));
  if (pic) { const image = await createImageBitmap(new Blob([await z.get(pic)!.read() as BlobPart])); const id = pic.replace(/\.\w+$/, ''); loaded.set(id, { id, data: syntheticBoard(id, image.width, image.height), image }); return; }
  for (const e of z.values()) { const b = await e.read(); if (isZip(b)) await ingest(b); }
}
async function onFiles(files: FileList) {
  info.textContent = 'Reading…'; note = '';
  for (const f of Array.from(files)) {
    if (/\.json$/i.test(f.name)) { importJson(await f.text(), f.name); continue; }
    try { await ingest(new Uint8Array(await f.arrayBuffer()), f.name); } catch (e) { info.textContent = `Could not read ${f.name}: ${e}`; return; }
  }
  info.innerHTML = esc(`${loaded.size} board(s) loaded${modulesLoaded.length ? '; modules: ' + modulesLoaded.join(', ') : ''}. Choose a mission on the right.`) + note; render(); if (catalog.counters.length) await refreshArt();
}

// ---- scenario setup ----
const roleLabel = (r: Role) => r[0].toUpperCase() + r.slice(1);
const optOf = (r: Role) => scn!.options[r][choice[r] ?? 0];
const foeOf = (r: Role): Role => scn!.roles[0] === r ? scn!.roles[1] : scn!.roles[0];
const nameOf = (n: Nation) => n === 'USSR' ? 'Russians' : n === 'USA' ? 'Americans' : n;
function chooseScenario(id: string) {
  scn = allScn().find(s => s.id === id) ?? null; pieces = []; armed = null; valid = null; map = null; image = null; bidText = ''; varCounts = {};
  if (!scn) return;
  choice = { [scn.roles[0]]: 0, [scn.roles[1]]: 0 }; setupRole = scn.roles[1];
  const want = scn.boards.count, ids = [...loaded.keys()].sort();
  slots = Array.from({ length: want }, (_, i) => (want === 1 && scn!.boards.defaultBoard && loaded.has('bd0' + scn!.boards.defaultBoard) ? 'bd0' + scn!.boards.defaultBoard : ids[i] ?? ''));
  for (const r of scn.roles) rebuildRole(r);
}
function rebuildRole(r: Role) {
  queueMicrotask(() => { if (catalog.counters.length) refreshArt(); });
  pieces = pieces.filter(p => p.role !== r); const o = optOf(r), f = parseForce(o.force);
  for (const s of f.pieces) {
    const qty = s.qty ?? (varCounts[`${r}:${s.label}`] ??= 10);
    const n = s.kind === 'mines' ? 1 : qty;
    for (let i = 0; i < n; i++) pieces.push({ id: nextId++, role: r, nation: o.nation, kind: s.kind, label: s.kind === 'mines' ? `Mines ${s.qty}` : s.label, tag: s.tag, hex: null });
  }
}
function readLayout(): Layout {
  const l: Layout = { boardCount: scn?.boards.count ?? 1, ownHalf: {}, ownBoard: {}, exitEdge: ui.exit };
  if (!scn) return l; const [a, d] = scn.roles;
  l.ownHalf[d] = ui.half; l.ownHalf[a] = ui.half === 'left' ? 'right' : 'left';
  if (l.boardCount === 2) { l.ownBoard[d] = ui.ownBoard; l.ownBoard[a] = 1 - ui.ownBoard; }
  if (l.boardCount === 3) l.sideOwn = ui.sideOwn;
  return l;
}
function buildMap() {
  if (!scn) return; const bs = slots.map(s => loaded.get(s));
  if (bs.some(b => !b)) { info.textContent = 'Choose a loaded board for every slot first.'; return; }
  if (new Set(slots).size !== slots.length) { info.textContent = 'Use a different board in each slot.'; return; }
  map = mergeBoards(bs.map(b => b!.data));
  const c = document.createElement('canvas'); c.width = map.widthPx; c.height = map.heightPx;
  bs.forEach((b, i) => c.getContext('2d')!.drawImage(b!.image, 0, i * b!.data.heightPx));
  image = c; canvas.width = c.width; canvas.height = c.height; armed = null; valid = null; picks = [];
  for (const p of pieces) p.hex = null; render(); draw();
  info.textContent = 'Map built. Pick a counter from the tray, then click a hex to place it.';
}

// ---- placement ----
function problem(h: BoardHex, p: Piece): string | null {
  if (ignoreZones) return null;
  const k = key(h); if (pieces.some(q => q.hex === k && q.role !== p.role)) return 'enemy units are already in that hex';
  return placementProblem({ map: map!, layout: readLayout(), scenario: scn!, role: p.role }, h, optOf(p.role));
}
function arm(p: Piece | null) {
  armed = p; valid = null;
  if (p && map) { valid = new Set(); for (const h of map.hexes) if (!problem(h, p)) valid.add(key(h)); }
  render(); draw();
}
function onSetupClick(h: BoardHex) {
  if (!scn || !map) return;
  if (armed) {
    const bad = problem(h, armed);
    if (bad) { info.innerHTML = `<span class="bad">${esc(h.name)}: ${esc(bad)}</span>`; return; }
    armed.hex = key(h); const label = armed.label; armed = null; valid = null; render(); draw(); info.textContent = `${label} placed in ${h.name}.`; return;
  }
  const top = [...pieces].reverse().find(p => p.hex === key(h) && p.role === setupRole);
  if (top) { top.hex = null; arm(top); info.textContent = `Carrying ${top.label}. Click a hex to drop it, or right-click to return it to the tray.`; }
}

// ---- drawing ----
function hexPath(b: BoardData, h: BoardHex) { const R = colPitch(b) / 1.5; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i, x = h.cx + R * Math.cos(a), y = h.cy + R * Math.sin(a); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); }
const shortLabel = (p: Piece) => ({ 'Flamethrower': 'FT', 'Demo Charge': 'DC', 'Anti-Tank Rifle': 'ATR', '.50 cal MG': '.50', 'Panzerschreck': 'PzSk', 'Bazooka': 'Baz', 'Panzerfaust': 'PF' } as Record<string, string>)[p.label] ?? (p.kind === 'vehicle' || p.kind === 'gun' ? p.label.slice(0, 9) : p.label);
function drawCounter(p: Piece, x: number, y: number) {
  const a = art.get(artName(p) ?? ''); if (a) { const z = p.kind === 'squad' || p.kind === 'vehicle' || p.kind === 'gun' ? 44 : 36; ctx.drawImage(a.bmp, x - z / 2, y - z / 2, z, z); return; }
  const big = p.kind === 'squad' || p.kind === 'vehicle' || p.kind === 'gun', s = big ? 34 : p.kind === 'leader' ? 28 : 26, col = COLORS[p.nation];
  ctx.fillStyle = col; ctx.strokeStyle = p.role === scn!.roles[0] ? '#fff' : '#111'; ctx.lineWidth = 2;
  ctx.fillRect(x - s / 2, y - s / 2, s, s); ctx.strokeRect(x - s / 2, y - s / 2, s, s);
  ctx.fillStyle = dark(col) ? '#fff' : '#111'; ctx.font = `bold ${big ? 12 : 11}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(shortLabel(p), x, y, s - 2);
}
function draw() {
  if (!map || !image) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
  ctx.drawImage(image, 0, 0);
  if (showGrid) { ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; for (const h of map.hexes) { hexPath(map, h); ctx.stroke(); } }
  if (mode === 'setup' && valid) { ctx.fillStyle = 'rgba(80,220,120,.28)'; for (const h of map.hexes) if (valid.has(key(h))) { hexPath(map, h); ctx.fill(); } }
  if (hover && !picks.includes(hover)) { hexPath(map, hover); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill(); }
  for (const h of picks) { hexPath(map, h); ctx.fillStyle = 'rgba(255,215,0,.35)'; ctx.fill(); }
  if (picks.length === 2) { const [a, c] = picks, los = lineOfSight(map, a, c); ctx.strokeStyle = los.clear ? '#1a7f37' : '#c62828'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(c.cx, c.cy); ctx.stroke(); if (los.blockedAt) { ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.arc(los.blockedAt.x, los.blockedAt.y, 7, 0, 7); ctx.fill(); } }
  const byHex = new Map<string, Piece[]>(); for (const p of pieces) if (p.hex) (byHex.get(p.hex) ?? byHex.set(p.hex, []).get(p.hex)!).push(p);
  for (const h of map.hexes) { const ps = byHex.get(key(h)); if (!ps) continue; ps.slice(-5).forEach((p, i) => drawCounter(p, h.cx - 6 + i * 5, h.cy + 6 - i * 5)); if (ps.length > 5) { ctx.fillStyle = '#000'; ctx.font = 'bold 11px system-ui'; ctx.fillText('×' + ps.length, h.cx + 20, h.cy - 18); } }
}
const pos = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height }; };
canvas.addEventListener('mousemove', e => { if (!map) return; const p = pos(e); hover = hexAt(map, p.x, p.y); draw(); if (!hover) return;
  if (mode === 'setup' && armed) { const bad = problem(hover, armed); info.innerHTML = `${esc(hover.name)} (${esc(hover.terrainName)}): ` + (bad ? `<span class="bad">${esc(bad)}</span>` : '<span class="good">OK to place here</span>'); }
  else if (picks.length < 2) info.textContent = `${hover.name}: ${hover.terrainName} (TEM ${TEM[hover.terrainClass] ?? 0})`; });
canvas.addEventListener('click', e => { if (!map) return; const p = pos(e), h = hexAt(map, p.x, p.y); if (!h) return;
  if (mode === 'setup') { onSetupClick(h); return; }
  picks = picks.length >= 2 ? [h] : [...picks, h]; draw();
  if (picks.length === 2) { const [a, c] = picks, los = lineOfSight(map, a, c); info.textContent = `${a.name} → ${c.name}: range ${hexRange(map, a, c)}, ` + (los.unknown ? 'LOS unknown (no terrain data)' : los.clear ? `LOS clear (${los.hindrances} hindrance)` : `LOS blocked by ${los.blockedAt!.terrain}`); } });
canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (armed) { armed = null; valid = null; render(); draw(); info.textContent = 'Returned to the tray.'; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && armed) { armed = null; valid = null; render(); draw(); } });

// ---- side panel ----
function chip(p: Piece) { const c = COLORS[p.nation]; const a = art.get(artName(p) ?? '');
  if (a) return `<img class="chip${armed === p ? ' armed' : ''}${p.hex ? ' done' : ''}" data-piece="${p.id}" src="${a.url}" width="40" height="40" style="min-width:0;padding:0;border:0;background:none" title="${esc(p.label)}${p.cost ? ' (' + p.cost + ' pts)' : ''}">`; const cls = 'chip' + (armed === p ? ' armed' : '') + (p.hex ? ' done' : ''); return `<span class="${cls}" data-piece="${p.id}" style="background:${c};color:${dark(c) ? '#fff' : '#111'}" title="${esc(p.label)}${p.cost ? ' (' + p.cost + ' pts)' : ''}">${esc(shortLabel(p))}</span>`; }
function render() {
  const sel = (id: string, opts: string[], cur: string) => `<select id="${id}">${opts.map(o => `<option${o === cur ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  let h = `<h3>Mission</h3><select id="scn"><option value="">Choose a scenario…</option>${allScn().map(s => `<option value="${esc(s.id)}"${scn?.id === s.id ? ' selected' : ''}>${esc(s.id)}: ${esc(s.name)}</option>`).join('')}</select>`;
  if (!scn) { side.innerHTML = h + '<p class="muted">15 scenarios from the Retro rulebook (R-A to R-O).</p>'; return; }
  h += `<div class="box"><b>Boards:</b> ${esc(scn.boards.text)}<br><b>Length:</b> ${esc(scn.length.text)}<br><b>Order:</b> ${esc(scn.order)}<br><b>Victory:</b> ${esc(scn.victory)}${scn.weather ? `<br><b>Weather:</b> ${esc(scn.weather)}` : ''}</div>`;
  if (scn.balance.length) h += `<div class="box muted"><b>Play balance (optional):</b><br>${scn.balance.map(esc).join('<br>')}</div>`;
  if (scn.variations?.length) h += `<div class="box muted"><b>Variations:</b><br>${scn.variations.map(esc).join('<br>')}</div>`;
  if (scn.bid) h += `<h3>Bidding</h3><div class="muted">${esc(scn.bid.winner)} bid (${esc(scn.bid.what)}) plays the ${esc(scn.bid.plays)}.</div><div class="row"><input id="bid1" type="password" size="4" placeholder="P1"><input id="bid2" type="password" size="4" placeholder="P2"><button id="reveal">Reveal</button></div><div>${esc(bidText)}</div>`;
  h += '<h3>Forces</h3>';
  for (const r of scn.roles) {
    const opts = scn.options[r], o = optOf(r);
    h += `<div class="box"><b>${roleLabel(r)}</b> <select data-opt="${r}">${opts.map((x, i) => `<option value="${i}"${i === (choice[r] ?? 0) ? ' selected' : ''}>${esc(x.label ?? nameOf(x.nation))}</option>`).join('')}</select><br>ELR ${o.elr} · SAN ${o.san}${o.offboard ? ' · <i>not set up on the map</i>' : ''}<br><span class="muted">${esc(o.setup)}</span>`;
    for (const s of parseForce(o.force).pieces.filter(p => p.qty === null)) h += `<div class="row">${esc(s.label)}${s.tag ? ' (' + s.tag + ')' : ''} count: <input type="number" min="0" max="60" size="3" style="width:56px" data-var="${r}:${s.label}" value="${varCounts[`${r}:${s.label}`] ?? 10}"></div>`;
    h += '</div>';
  }
  h += '<h3>Boards</h3>';
  slots.forEach((s, i) => { h += `<div class="row">${scn!.boards.count > 1 ? ['Top', 'Middle', 'Bottom'][scn!.boards.count === 2 && i === 1 ? 2 : i] : 'Board'}: ${sel('slot' + i, ['', ...[...loaded.keys()].sort()], s)}</div>`; });
  const [a, d] = scn.roles;
  if (scn.boards.count === 1) h += `<div class="row">${roleLabel(d)} owns: ${sel('half', ['left', 'right'], ui.half)} <small>(left = rows A-P, right = R-GG)</small></div>`;
  if (scn.id === 'R-B') h += `<div class="row">Exit edge: ${sel('exit', ['left', 'right'], ui.exit)}</div>`;
  if (scn.boards.count === 2) h += `<div class="row">${roleLabel(d)}'s board: ${sel('ownBoard', ['top', 'bottom'], ui.ownBoard === 0 ? 'top' : 'bottom')}</div>`;
  if (scn.id === 'R-N') h += `<div class="row">Defender's second board: ${sel('sideOwn', ['top', 'bottom'], ui.sideOwn === 0 ? 'top' : 'bottom')}</div>`;
  h += `<div class="row"><button id="build">${map ? 'Rebuild map (clears placements)' : 'Build map'}</button></div>`;
  if (map) {
    h += `<h3>Place counters</h3><div class="row">Setting up: ${sel('role', scn.roles.map(roleLabel), roleLabel(setupRole))} <label><input type="checkbox" id="ign"${ignoreZones ? ' checked' : ''}> ignore zone limits</label></div>`;
    for (const r of scn.roles) {
      const o = optOf(r), f = parseForce(o.force), mine = pieces.filter(p => p.role === r), placed = mine.filter(p => p.hex).length;
      h += `<div class="box"><b>${roleLabel(r)} (${esc(nameOf(o.nation))})</b> ${placed}/${mine.length} placed<br>`;
      if (o.offboard) h += '<span class="muted">Reserve: enters or drops during play.</span><br>';
      if (f.points) { const spent = mine.reduce((n, p) => n + (p.cost ?? 0), 0);
        h += `<div class="row">Squad points: <b class="${spent > f.points ? 'bad' : ''}">${spent}</b> / ${f.points} <select data-buy="${r}">${Object.keys(SQUAD_COST[o.nation]).map(k => `<option value="${k}">${k} (${SQUAD_COST[o.nation][k]})</option>`).join('')}</select><button data-add="${r}">Add</button></div>`; }
      h += mine.map(chip).join('') + '</div>';
    }
    h += `<div class="row"><button id="save">Save setup</button><label>Load setup: <input id="loadjson" type="file" accept=".json"></label></div><small>Click a counter, then a green hex. Click a placed counter to pick it up again; right-click or Esc returns it.</small>`;
  }
  side.innerHTML = h;
}
side.addEventListener('change', e => {
  const t = e.target as HTMLSelectElement & HTMLInputElement; if (!t) return;
  if (t.id === 'scn') { chooseScenario(t.value); render(); draw(); return; }
  if (t.dataset.opt) { choice[t.dataset.opt as Role] = +t.value; rebuildRole(t.dataset.opt as Role); render(); draw(); return; }
  if (t.dataset.var) { varCounts[t.dataset.var] = Math.max(0, +t.value || 0); rebuildRole(t.dataset.var.split(':')[0] as Role); render(); draw(); return; }
  if (t.id.startsWith('slot')) { slots[+t.id.slice(4)] = t.value; return; }
  if (t.id === 'half') ui.half = t.value as 'left' | 'right'; if (t.id === 'exit') ui.exit = t.value as 'left' | 'right';
  if (t.id === 'ownBoard') ui.ownBoard = t.value === 'top' ? 0 : 1; if (t.id === 'sideOwn') ui.sideOwn = t.value === 'top' ? 0 : 2;
  if (t.id === 'role') { setupRole = t.value.toLowerCase() as Role; arm(null); }
  if (t.id === 'ign') ignoreZones = t.checked;
  if (t.id === 'loadjson' && t.files?.[0]) t.files[0].text().then(loadSetup);
});
side.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  if (t.id === 'build') buildMap(); if (t.id === 'save') saveSetup();
  if (t.id === 'reveal') reveal();
  if (t.dataset.add) { const r = t.dataset.add as Role, sel = side.querySelector(`select[data-buy="${r}"]`) as HTMLSelectElement, o = optOf(r);
    pieces.push({ id: nextId++, role: r, nation: o.nation, kind: 'squad', label: sel.value, hex: null, cost: squadCost(o.nation, sel.value) }); render(); refreshArt(); return; }
  const c = t.closest('[data-piece]') as HTMLElement | null;
  if (c) { const p = pieces.find(x => x.id === +c.dataset.piece!)!; if (optOf(p.role).offboard) { info.textContent = 'This force does not set up on the map.'; return; } if (p.hex) p.hex = null; setupRole = p.role; arm(armed === p ? null : p); }
});
function reveal() {
  const a = +(($('bid1') as HTMLInputElement)?.value), b = +(($('bid2') as HTMLInputElement)?.value); if (!scn?.bid || isNaN(a) || isNaN(b)) return;
  let w: number, note = ''; if (a === b) { w = Math.random() < 0.5 ? 1 : 2; note = ' (tied bids: die roll)'; } else w = (scn.bid.winner === 'high') === (a > b) ? 1 : 2;
  bidText = `Player 1 bid ${a}, Player 2 bid ${b}${note}. Player ${w} plays the ${scn.bid.plays}.`; render();
}

// ---- custom scenarios ----
function importScenarios(d: any, from: string): number {
  const list = Array.isArray(d) ? d : d.scenarios ?? [d]; let n = 0;
  for (const x of list) {
    const errs = validateScenario(x);
    if (errs.length) { note += `<div class="bad">${esc(from)} (${esc(String(x?.id ?? '?'))}) not loaded: ${errs.map(esc).join('; ')}</div>`; continue; }
    const i = custom.findIndex(c => c.id === x.id); if (i >= 0) custom[i] = x; else if (!SCENARIOS.some(b => b.id === x.id)) custom.push(x); else { note += `<div class="bad">Scenario id ${esc(String(x.id))} clashes with a built-in one; rename it.</div>`; continue; } n++;
  }
  return n;
}
function importJson(text: string, name: string) {
  let d: any; try { d = JSON.parse(text); } catch (e) { note += `<div class="bad">${esc(name)}: not valid JSON (${esc(String(e))})</div>`; return; }
  if (d.scenario && d.pieces) loadSetup(text); else { const n = importScenarios(d, name); if (n) note += `<div class="good">Imported ${n} scenario(s) from ${esc(name)}.</div>`; }
}

// ---- save / load ----
function saveSetup() {
  if (!scn) return;
  const data = { v: 1, scenario: scn.id, custom: custom.some(c => c.id === scn!.id) ? scn : undefined, choice, slots, ui, varCounts, pieces: pieces.map(p => ({ role: p.role, nation: p.nation, kind: p.kind, label: p.label, tag: p.tag, hex: p.hex, cost: p.cost })) };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })); a.download = `retro-${scn.id}-setup.json`; a.click();
}
function loadSetup(text: string) {
  try {
    const d = JSON.parse(text); if (d.custom) importScenarios(d.custom, 'saved setup'); chooseScenario(d.scenario); choice = d.choice; slots = d.slots; ui = d.ui; varCounts = d.varCounts ?? {};
    buildMap(); pieces = d.pieces.map((p: Omit<Piece, 'id'>) => ({ ...p, id: nextId++ })); render(); draw(); info.textContent = 'Setup loaded.';
  } catch (e) { info.textContent = 'Could not load that setup file: ' + e; }
}

$<HTMLInputElement>('files').addEventListener('change', e => onFiles((e.target as HTMLInputElement).files!));
$<HTMLInputElement>('grid').addEventListener('change', e => { showGrid = (e.target as HTMLInputElement).checked; draw(); });
document.querySelectorAll<HTMLInputElement>('input[name=mode]').forEach(r => r.addEventListener('change', () => { mode = r.value as 'setup' | 'inspect'; picks = []; draw(); }));
render();
