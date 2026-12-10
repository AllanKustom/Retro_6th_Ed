/**
 * Pure string parsing of a VASSAL module's buildFile.xml (no zip library needed here).
 * VASSAL stores each counter ("PieceSlot") as a tab-separated, backslash-nested trait string.
 * We only pull what the game needs: display name, gpid, size, and the image names it references.
 */
export interface ParsedPiece {
  name: string; gpid: string; width: number; height: number;
  images: string[];          // candidate image names (resolved against the module's images/ later)
  prototypes: string[];
  group: string;             // enclosing ListWidget / TabWidget name, e.g. "German"
  front?: string;            // resolved front image file (needs the file list)
  broken?: string;           // resolved broken-side image file
}

const decodeXml = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function parsePieceSlots(xml: string, files?: Set<string>): ParsedPiece[] {
  const out: ParsedPiece[] = [];
  const groupStack: string[] = [];
  const tag = /<(\/?)(VASSAL\.build\.widget\.(?:ListWidget|TabWidget|BoxWidget|PanelWidget|PieceSlot))\b([^>]*?)(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(xml))) {
    const [, closing, kind, attrs, selfClose] = m;
    const attr = (n: string) => { const a = new RegExp(`\\b${n}="([^"]*)"`).exec(attrs); return a ? decodeXml(a[1]) : ''; };
    if (kind.endsWith('PieceSlot')) {
      if (closing || selfClose) continue;
      const end = xml.indexOf('</VASSAL.build.widget.PieceSlot>', tag.lastIndex);
      const def = decodeXml(xml.slice(tag.lastIndex, end));
      const images = new Set<string>();
      for (const emb of def.split(/emb2;/).slice(1)) {
        // image lists are comma separated tokens in a ';' field; keep tokens that look like file names
        for (const tok of emb.split(/[;\t\\]/)) for (const part of tok.split(',')) {
          const t = part.trim();
          if (/\.(gif|png|jpe?g)$/i.test(t) || /^[A-Za-z][\w\- ]*\d[\w\- ]*$/.test(t) && t.length > 4) images.add(t);
        }
      }
      const protos = [...def.matchAll(/prototype;([^\t\\]+)/g)].map(x => x[1]);
      let front: string | undefined, broken: string | undefined;
      if (files) for (const emb of def.split(/emb2;/).slice(1)) {
        const tk = emb.split(/[\t\\]/)[0].split(';');       // fields of this embellishment layer
        for (let i = 0; i + 1 < tk.length; i++) {
          const imgs = tk[i].split(','), names = tk[i + 1].split(',');
          if (imgs.length !== names.length) continue;
          imgs.forEach((im, k) => { if (/^transparent(\.gif)?$/i.test(im.trim())) return; const f = resolveImage(im.trim(), files); if (!f) return;
            if (names[k].trim() === '') front ??= f; else if (/broken/i.test(names[k])) broken ??= f; });
        }
      }
      out.push({ front, broken, name: attr('entryName'), gpid: attr('gpid'), width: +attr('width') || 0, height: +attr('height') || 0,
                 images: [...images], prototypes: protos, group: groupStack.filter(Boolean).join(' / ') });
      tag.lastIndex = end;
    } else if (!selfClose) {
      if (closing) groupStack.pop(); else groupStack.push(attr('entryName') || attr('name'));
    }
  }
  return out;
}

/** Resolve an image token against the module's images/ file list (tries common extensions). */
export function resolveImage(token: string, files: Set<string>): string | null {
  if (files.has(token)) return token;
  for (const ext of ['.gif', '.png']) if (files.has(token + ext)) return token + ext;
  return null;
}

/** Best-effort classification from names like "4-6-7  1st Line " or "8-1". */
export function classifyPiece(name: string) {
  const sq = /^(\d+)-(\d+)-(\d+)\s*(.*)$/.exec(name.trim());
  if (sq) return { type: 'squad' as const, fp: +sq[1], range: +sq[2], morale: +sq[3], quality: sq[4].trim() };
  const ld = /^(\d+)-(\d+)$/.exec(name.trim());
  if (ld) return { type: 'leader' as const, morale: +ld[1], mod: +ld[2] };
  return { type: 'other' as const };
}
