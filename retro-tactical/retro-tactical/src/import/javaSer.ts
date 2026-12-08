/**
 * Minimal reader for Java Object Serialization streams (enough for VASL/CASL .map files).
 * Input must already be gunzipped. No dependencies; works in Node and the browser.
 */
export interface ClassDesc { name: string; flags: number; fields: { type: string; name: string }[]; superDesc: ClassDesc | null; }
export interface JObject { __class: string; fields: Record<string, unknown>; annotations: unknown[]; }
export type JValue = null | number | boolean | string | Uint8Array | JValue[] | JObject | ClassDesc;

const SC_WRITE_METHOD = 0x01, SC_EXTERNALIZABLE = 0x04, SC_ENUM = 0x10;

export function readJavaSerialized(buf: Uint8Array): JValue {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const td = new TextDecoder('utf-8');
  let p = 0;
  const handles: unknown[] = [];
  const u8 = () => buf[p++];
  const i16 = () => { const v = dv.getInt16(p); p += 2; return v; };
  const u16 = () => { const v = dv.getUint16(p); p += 2; return v; };
  const i32 = () => { const v = dv.getInt32(p); p += 4; return v; };
  const utf = () => { const n = u16(); const s = td.decode(buf.subarray(p, p + n)); p += n; return s; };

  if (u16() !== 0xaced) throw new Error('not a Java serialization stream');
  u16(); // version

  function classDesc(): ClassDesc | null {
    const tc = u8();
    if (tc === 0x70) return null;
    if (tc === 0x71) return handles[i32() - 0x7e0000] as ClassDesc;
    if (tc !== 0x72) throw new Error('bad classdesc tc ' + tc.toString(16));
    const d: ClassDesc = { name: utf(), flags: 0, fields: [], superDesc: null };
    p += 8; // serialVersionUID
    handles.push(d);
    d.flags = u8();
    const n = u16();
    for (let i = 0; i < n; i++) {
      const type = String.fromCharCode(u8()); const name = utf();
      if (type === 'L' || type === '[') { content(); } // class name string (consumes a handle slot if new)
      d.fields.push({ type, name });
    }
    while (buf[p] !== 0x78) content();  // class annotations
    p++;
    d.superDesc = classDesc();
    return d;
  }

  function prim(t: string): number | boolean {
    switch (t) {
      case 'B': return dv.getInt8(p++);
      case 'C': return u16();
      case 'D': { const v = dv.getFloat64(p); p += 8; return v; }
      case 'F': { const v = dv.getFloat32(p); p += 4; return v; }
      case 'I': return i32();
      case 'J': { const v = Number(dv.getBigInt64(p)); p += 8; return v; }
      case 'S': return i16();
      case 'Z': return u8() !== 0;
      default: throw new Error('bad prim ' + t);
    }
  }

  function array(desc: ClassDesc): JValue {
    const n = i32();
    const et = desc.name[1];
    if (et === 'B') { const a = buf.slice(p, p + n); p += n; handles.push(a); return a; }
    const arr: JValue[] = []; handles.push(arr);
    for (let i = 0; i < n; i++) arr.push((et === 'L' || et === '[') ? (content() as JValue) : (prim(et) as JValue));
    return arr;
  }

  function object(): JValue {
    const desc = classDesc()!;
    if (desc.flags & SC_ENUM) { const name = content() as string; const e = { __class: desc.name, fields: { name }, annotations: [] }; handles.push(e); return e; }
    const obj: JObject = { __class: desc.name, fields: {}, annotations: [] };
    handles.push(obj);
    const chain: ClassDesc[] = []; for (let d: ClassDesc | null = desc; d; d = d.superDesc) chain.unshift(d);
    for (const d of chain) {
      if (d.flags & SC_EXTERNALIZABLE) throw new Error('externalizable not supported: ' + d.name);
      for (const f of d.fields) obj.fields[f.name] = (f.type === 'L' || f.type === '[') ? content() : prim(f.type);
      if (d.flags & SC_WRITE_METHOD) { while (buf[p] !== 0x78) obj.annotations.push(content()); p++; }
    }
    return obj;
  }

  function content(): unknown {
    const tc = u8();
    switch (tc) {
      case 0x70: return null;
      case 0x71: return handles[i32() - 0x7e0000];
      case 0x72: p--; return classDesc();
      case 0x73: return object();
      case 0x74: { const s = utf(); handles.push(s); return s; }
      case 0x7c: { const n = Number(dv.getBigInt64(p)); p += 8; const s = td.decode(buf.subarray(p, p + n)); p += n; handles.push(s); return s; }
      case 0x75: { const d = classDesc()!; return array(d); }
      case 0x76: { const d = classDesc(); handles.push(d); return d; }
      case 0x77: { const n = u8(); const b = buf.slice(p, p + n); p += n; return b; }
      case 0x7a: { const n = i32(); const b = buf.slice(p, p + n); p += n; return b; }
      case 0x79: handles.length = 0; return null;
      case 0x7e: { const d = classDesc()!; const e = { __class: d.name, fields: { name: null as unknown }, annotations: [] }; handles.push(e); e.fields.name = content(); return e; }
      default: throw new Error(`unknown tc 0x${tc.toString(16)} at ${p - 1}`);
    }
  }
  return content() as JValue;
}
