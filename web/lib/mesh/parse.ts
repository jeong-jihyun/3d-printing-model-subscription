import { unzipSync, strFromU8 } from 'fflate';

export interface Soup { p: number[] | Float32Array; parts?: number[] }
/** 파일은 z가 위쪽이므로 y가 위쪽이 되게 돌린다 */
const up = (a: number[], x: number, y: number, z: number) => { a.push(x, z, -y); };

export function parseSTL(buf: ArrayBuffer): Soup {
  const dv = new DataView(buf), n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  if (n > 0 && 84 + n * 50 <= buf.byteLength && 84 + n * 50 >= buf.byteLength - 1024) {
    const p = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const o = 96 + i * 50 + k * 12, w = i * 9 + k * 3;
      p[w] = dv.getFloat32(o, true); p[w + 1] = dv.getFloat32(o + 8, true); p[w + 2] = -dv.getFloat32(o + 4, true);
    }
    return { p };
  }
  const t = new TextDecoder().decode(buf), re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g, p: number[] = [];
  let m: RegExpExecArray | null; while ((m = re.exec(t))) up(p, +m[1], +m[2], +m[3]);
  if (p.length < 9 || p.length % 9) throw new Error('stl');
  return { p };
}

export function parseOBJ(buf: ArrayBuffer): Soup {
  const v: number[] = [], p: number[] = [];
  for (const line of new TextDecoder().decode(buf).split('\n')) {
    const s = line.trim().split(/\s+/);
    if (s[0] === 'v') v.push(+s[1], +s[2], +s[3]);
    else if (s[0] === 'f') {
      const f = s.slice(1).map(x => { const i = parseInt(x, 10); return (i < 0 ? v.length / 3 + i : i - 1) * 3; });
      for (let i = 1; i < f.length - 1; i++) for (const k of [f[0], f[i], f[i + 1]]) up(p, v[k], v[k + 1], v[k + 2]);
    }
  }
  if (p.length < 9) throw new Error('obj');
  return { p };
}

type Mat = number[]; // 3MF의 4x3 행렬
const ID: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const mul = (a: Mat, b: Mat): Mat => { // a 먼저, b 나중
  const r: Mat = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j] + (i === 3 ? b[9 + j] : 0)); return r;
};
const attr = (tag: string, n: string) => new RegExp(`(?:^|\\s)(?:\\w+:)?${n}\\s*=\\s*"([^"]*)"`).exec(tag)?.[1];
const UNIT: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
interface Obj { v?: Float64Array; t?: Uint32Array; comps?: { id: string; path?: string; m: Mat }[] }

/** 3MF: 묶음 안의 모델 파일을 읽는다. 다른 파일을 가리키는 부품(Bambu·Orca 방식)도 따라간다 */
export function parse3MF(buf: ArrayBuffer): Soup {
  const zip = unzipSync(new Uint8Array(buf), { filter: f => /\.model$|\.rels$/i.test(f.name) });
  const norm = (s: string) => s.replace(/^\/+/, '').toLowerCase(), files = new Map(Object.keys(zip).map(k => [norm(k), k]));
  const rel = files.get('_rels/.rels');
  const main = rel && [...strFromU8(zip[rel]).matchAll(/<Relationship\b[^>]*>/g)].map(x => x[0]).find(x => /3dmodel"/.test(x));
  const root = norm((main && attr(main, 'Target')) || '3D/3dmodel.model');
  const cache = new Map<string, { objs: Map<string, Obj>; xml: string; unit: number }>();
  const open = (path: string) => {
    const c = cache.get(path); if (c) return c;
    const k = files.get(path); if (!k) throw new Error('3mf');
    const xml = strFromU8(zip[k]), objs = new Map<string, Obj>(), re = /<(?:\w+:)?object\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?object>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml))) {
      const id = attr(m[1], 'id')!, body = m[2], o: Obj = {};
      if (/<(?:\w+:)?mesh\b/.test(body)) {
        const vs: number[] = [], ts: number[] = [];
        for (const x of body.matchAll(/<(?:\w+:)?vertex\b([^>]*)>/g)) vs.push(+attr(x[1], 'x')!, +attr(x[1], 'y')!, +attr(x[1], 'z')!);
        for (const x of body.matchAll(/<(?:\w+:)?triangle\b([^>]*)>/g)) ts.push(+attr(x[1], 'v1')!, +attr(x[1], 'v2')!, +attr(x[1], 'v3')!);
        o.v = Float64Array.from(vs); o.t = Uint32Array.from(ts);
      } else o.comps = [...body.matchAll(/<(?:\w+:)?component\b([^>]*)>/g)].map(x => ({ id: attr(x[1], 'objectid')!, path: attr(x[1], 'path'), m: attr(x[1], 'transform')?.trim().split(/\s+/).map(Number) ?? ID }));
      objs.set(id, o);
    }
    const r = { objs, xml, unit: UNIT[attr(/<(?:\w+:)?model\b[^>]*>/.exec(xml)?.[0] ?? '', 'unit') ?? 'millimeter'] ?? 1 };
    cache.set(path, r); return r;
  };
  const R = open(root), p: number[] = [], parts: number[] = [], k = R.unit;
  const add = (path: string, id: string, m: Mat, deep: number) => {
    const o = open(path).objs.get(id); if (!o || deep > 12) return;
    if (o.v && o.t) for (const i of o.t) { const x = o.v[i * 3], y = o.v[i * 3 + 1], z = o.v[i * 3 + 2]; up(p, (x * m[0] + y * m[3] + z * m[6] + m[9]) * k, (x * m[1] + y * m[4] + z * m[7] + m[10]) * k, (x * m[2] + y * m[5] + z * m[8] + m[11]) * k); }
    o.comps?.forEach(c => add(c.path ? norm(c.path) : path, c.id, mul(c.m, m), deep + 1));
  };
  for (const x of (/<(?:\w+:)?build\b[\s\S]*?<\/(?:\w+:)?build>/.exec(R.xml)?.[0] ?? '').matchAll(/<(?:\w+:)?item\b([^>]*)>/g)) {
    if (attr(x[1], 'printable') === '0') continue;
    const before = p.length, path = attr(x[1], 'path');
    add(path ? norm(path) : root, attr(x[1], 'objectid')!, attr(x[1], 'transform')?.trim().split(/\s+/).map(Number) ?? ID, 0);
    if (p.length > before) parts.push(p.length);
  }
  if (p.length < 9) throw new Error('3mf');
  return { p, parts };
}

export const READABLE = ['stl', '3mf', 'obj'];
export function parseFile(ext: string, buf: ArrayBuffer): Soup {
  if (ext === 'stl') return parseSTL(buf);
  if (ext === '3mf') return parse3MF(buf);
  if (ext === 'obj') return parseOBJ(buf);
  throw new Error('unsupported');
}
