import { PRINTERS } from './seed';
import type { Data, Drop, Model, PrintLog, Sales } from './types';

/** 서버에는 모델 하나, 기록 하나를 한 칸씩 담는다. m:모델ID, l:기록ID(출력 기록, kind가 있으면 공개 일정이나 판매 묶음), set(프린터·재료·출력 설정·환율) */
export type Doc = Model | PrintLog | Drop | Sales | Set_;
type Set_ = Pick<Data, 'printers' | 'mats' | 'setup' | 'rates'>;
export type Docs = Record<string, Doc>;
/** 마지막으로 맞춘 상태: 서버 번호와 내용의 지문. 지문이 빈 글자면 없는 것 */
export type Base = Record<string, { rev: number; h: string }>;
export type Remote = Record<string, { rev: number; data: Doc | null }>;

/** 예시 모델과 예시에 딸린 기록은 이 기기에만 둔다 */
export function toDocs(d: Data): Docs {
  const o: Docs = { set: { printers: d.printers, mats: d.mats, setup: d.setup, rates: d.rates } }, mine = new Set<string>();
  for (const m of d.models) if (!m.example) { o['m:' + m.id] = m; mine.add(m.id); }
  for (const l of d.logs) if (mine.has(l.model) && !l.id.startsWith('ex-')) o['l:' + l.id] = l;
  for (const x of [...d.drops, ...d.sales]) if (!x.id.startsWith('ex-')) o['l:' + x.id] = x;
  return o;
}
/** 서버(jsonb)가 칸 순서를 바꾸므로 순서와 상관없이 같은 글자로 만든다 */
const flat = (v: unknown): string => Array.isArray(v) ? `[${v.map(flat).join()}]` : v && typeof v === 'object' ? `{${Object.entries(v).filter(x => x[1] !== undefined).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, x]) => JSON.stringify(k) + ':' + flat(x)).join()}}` : JSON.stringify(v) ?? 'null';
export function print(v: unknown): string {
  if (v === undefined || v === null) return ''; const s = flat(v); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return s.length.toString(36) + '.' + (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
const byId = <T extends { id: string }>(first: T[], rest: T[]) => [...first, ...rest.filter(x => !first.some(y => y.id === x.id))];
/** 두 기기에서 따로 고친 것 합치기. first = 이 기기를 처음 계정에 잇는 때 */
export function merge(k: string, mine: Doc, theirs: Doc, first: boolean): Doc {
  if (k === 'set') {
    const a = mine as Set_, b = theirs as typeof a;
    return first ? { printers: byId(b.printers, a.printers.filter(p => !PRINTERS.some(q => q.id === p.id))), mats: byId(b.mats, a.mats), setup: b.setup, rates: b.rates ?? a.rates } : { printers: byId(a.printers, b.printers), mats: byId(a.mats, b.mats), setup: a.setup, rates: a.rates ?? b.rates };
  }
  if (k.startsWith('m:')) {
    const a = mine as Model, b = theirs as Model, [n, o] = a.updated >= b.updated ? [a, b] : [b, a], vs = [...n.versions, ...o.versions.filter(x => !n.versions.some(y => y.v === x.v))];
    return { ...n, versions: vs.sort((x, y) => parseInt(x.v.slice(1), 10) - parseInt(y.v.slice(1), 10)) };
  }
  return mine;
}
export interface Plan { set: Docs; drop: string[]; push: { key: string; data: Doc | null; rev: number }[]; base: Base }
/** 이 기기, 마지막으로 맞춘 상태, 서버를 견주어 할 일을 정한다. server는 서버의 전체 목록이고, 번호가 그대로인 칸은 내용을 비워 둬도 된다 */
export function plan(local: Docs, base: Base, server: Remote): Plan {
  const p: Plan = { set: {}, drop: [], push: [], base: {} };
  for (const k of new Set([...Object.keys(local), ...Object.keys(base), ...Object.keys(server)])) {
    const l = local[k], b = base[k], s = server[k], h = print(l), mine = h !== (b?.h ?? ''), theirs = !!s && s.rev !== (b?.rev ?? 0), sh = theirs ? print(s.data) : '';
    if (!s) { if (l) p.push.push({ key: k, data: l, rev: 0 }); continue; } // 서버에 없으면 새로 올린다
    if (!theirs) { p.base[k] = b; if (mine) p.push.push({ key: k, data: l ?? null, rev: s.rev }); continue; }
    p.base[k] = { rev: s.rev, h: sh };
    if (sh === h) continue;
    if (!mine || !l) { if (s.data) p.set[k] = s.data; else if (l) p.drop.push(k); continue; } // 여기서 지웠어도 다른 기기가 고쳤으면 살린다
    if (!s.data) { p.push.push({ key: k, data: l, rev: s.rev }); continue; }
    const m = merge(k, l, s.data, !b), mh = print(m);
    if (mh !== h) p.set[k] = m;
    if (mh !== sh) p.push.push({ key: k, data: m, rev: s.rev });
  }
  return p;
}
export function apply(d: Data, set: Docs, drop: string[]): Data {
  const gone = new Set(drop); let { models, logs, drops, sales } = d; const o = { ...d };
  models = models.filter(m => !gone.has('m:' + m.id)); logs = logs.filter(l => !gone.has('l:' + l.id) && !gone.has('m:' + l.model)); drops = drops.filter(x => !gone.has('l:' + x.id)); sales = sales.filter(x => !gone.has('l:' + x.id));
  for (const [k, v] of Object.entries(set)) {
    if (k === 'set') Object.assign(o, v);
    else if (k.startsWith('m:')) { const m = v as Model; models = models.some(x => x.id === m.id) ? models.map(x => (x.id === m.id ? m : x)) : [m, ...models]; }
    else if ('kind' in v && v.kind === 'drop') drops = [v, ...drops.filter(x => x.id !== v.id)];
    else if ('kind' in v && v.kind === 'sales') sales = [v, ...sales.filter(x => x.id !== v.id)];
    else { const l = v as PrintLog; logs = [l, ...logs.filter(x => x.id !== l.id)]; }
  }
  return { ...o, models, drops, sales, logs: [...logs].sort((a, b) => b.date.localeCompare(a.date)) };
}
