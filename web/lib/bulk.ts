import { CATS, ORIGINS, type Model, type Origin } from './types';

/** 따옴표, 줄바꿈이 든 칸까지 읽는 CSV. 첫 줄을 제목으로 쓴다 */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]; let cell = '', q = false; const t = text.replace(/^\uFEFF/, '');
  const end = () => { rows[rows.length - 1].push(cell.trim()); cell = ''; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += c; i++; } else q = false; }
    else if (c === '"' && !cell.trim()) { q = true; cell = ''; } else if (c === ',') end(); else if (c === '\n') { end(); rows.push([]); } else if (c !== '\r') cell += c;
  }
  end(); const [head, ...body] = rows.filter(r => r.some(Boolean));
  return head ? body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))) : [];
}
/** 엑셀로 다시 저장한 목록(EUC-KR)도 읽는다 */
export function decode(b: ArrayBuffer) { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('euc-kr').decode(b); } }

export interface Entry { key: string; ver: number; part: string; ext: string; name: string }
/** 01_cable-clip_v2_a-body.stl → 묶음 01_cable-clip, 버전 2, 부품 a-body */
export function entryOf(file: string): Entry {
  const name = file.split('/').pop()!, dot = name.lastIndexOf('.'), stem = name.slice(0, dot), m = /^(.+?)_v(\d+)(?:_(.+))?$/i.exec(stem);
  return { key: m ? m[1] : stem, ver: m ? +m[2] : 1, part: m?.[3] ?? '', ext: name.slice(dot + 1).toLowerCase(), name };
}
const RANK = ['3mf', 'stl', 'obj'];
export interface Plan<F> { src: string; name: string; cat: string; origin: Origin; ai: boolean; use: string; care: string; model?: Model; same: { v: string; file: F }[]; versions: { file: F; ext: string; note: string; size?: number[] }[]; have: number }
/** 파일과 목록을 모델 단위로 묶는다. 같은 버전에 여러 형식이 있으면 부품이 다 든 3MF를 고른다 */
export function plan<F extends { name: string }>(files: F[], rows: Record<string, string>[], models: Model[]): Plan<F>[] {
  const g = new Map<string, Map<number, { e: Entry; file: F }[]>>();
  for (const file of files) { const e = entryOf(file.name); if (!RANK.includes(e.ext)) continue; const vs = g.get(e.key) ?? new Map(); g.set(e.key, vs); vs.set(e.ver, [...(vs.get(e.ver) ?? []), { e, file }]); }
  const out: Plan<F>[] = [];
  const make = (src: string, key: string, part: string, list: { ver: number; e: Entry; file: F }[]) => {
    const mine = rows.filter(r => r['폴더'] === key || (r['번호'] && /^\d+_/.test(key) && +r['번호'] === parseInt(key, 10))), of = (v: number) => mine.find(r => parseInt((r['버전'] ?? '').replace(/\D/g, ''), 10) === v), r = of(list[list.length - 1].ver) ?? mine[0] ?? {};
    const base = r['모델명'] || key.replace(/^\d+_/, '').replace(/[_-]+/g, ' ').trim() || key, model = models.find(m => m.src === src), old = new Set(model?.versions.map(v => v.file?.name)), fresh = list.filter(x => !old.has(x.e.name));
    out.push({
      src, name: (part ? `${base} ${part}` : base).slice(0, 60), cat: (CATS as readonly string[]).includes(r['분류']) ? r['분류'] : '기타', origin: ORIGINS.find(o => o === r['만든방법']) ?? '직접 제작', ai: r['AI사용'] === '예', model, have: list.length - fresh.length, use: (r['쓰임'] ?? '').slice(0, 200), care: (r['주의사항'] ?? '').slice(0, 500),
      same: list.flatMap(x => { const v = model?.versions.find(y => y.file?.name === x.e.name); return v ? [{ v: v.v, file: x.file }] : []; }),
      versions: fresh.map(x => { const q = of(x.ver), size = q && !part ? ['가로', '세로', '높이'].map(k => parseFloat(q[k])) : undefined; return { file: x.file, ext: x.e.ext, note: q?.['버전설명'] || (x.ver === 1 ? '첫 버전' : `${x.ver}번째 버전`), size: size?.every(n => n > 0) ? size : undefined }; }),
    });
  };
  for (const [key, vs] of g) {
    const list = [...vs].sort((a, b) => a[0] - b[0]), parts = new Map<string, { ver: number; e: Entry; file: F }[]>();
    for (const [ver, xs] of list) {
      const best = [...xs].sort((a, b) => RANK.indexOf(a.e.ext) - RANK.indexOf(b.e.ext)), whole = best.find(x => !x.e.part), use = whole ? [whole] : [...new Map([...best].reverse().map(x => [x.e.part, x])).values()];
      for (const x of use) parts.set(x.e.part, [...(parts.get(x.e.part) ?? []), { ver, ...x }]);
    }
    for (const [part, l] of parts) make(part ? `${key}/${part}` : key, key, part, l);
  }
  return out.sort((a, b) => a.src.localeCompare(b.src, 'ko', { numeric: true }));
}
/** 목록에 적힌 크기와 실제 크기가 0.5mm 넘게 다른가. 눕힌 방향 차이는 보지 않는다 */
export const sizeOff = (want: number[] | undefined, got: number[]) => !!want && want.some((n, i) => Math.abs(n - got[i]) > 0.5);
