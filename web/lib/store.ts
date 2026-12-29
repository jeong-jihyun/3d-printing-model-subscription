'use client';
import { useSyncExternalStore } from 'react';
import { dropFile, dropFiles, fileKey, loadData, putFile, saveData } from './db';
import { forget } from './mesh/client';
import { NO_FILTER, addLog, nextVersionName, today, type Filter } from './rules';
import { book, empty, examples, withBook } from './seed';
import { postpone } from './drops';
import { apply, type Docs } from './sync';
import type { Data, Drop, MeshStat, Listing, Model, Origin, Perm, PrintLog, Rights, Sales, Setup, Unit, Version } from './types';

interface State { data: Data; ready: boolean; broken: boolean; filter: Filter; toast: { n: number; text: string } }
let s: State = { data: empty(), ready: false, broken: false, filter: NO_FILTER, toast: { n: 0, text: '' } };
const subs = new Set<() => void>(), first = s;
const set = (p: Partial<State>) => { s = { ...s, ...p }; subs.forEach(f => f()); };
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => s, () => first);

/** 처음 연 기기의 자료 */
const fresh = (): Data => { const e = examples(); return { ...empty(), ...e, models: [...e.models, ...book()], examples: true }; };
let started = false, queue: Promise<unknown> = Promise.resolve();
export function start() {
  if (started) return; started = true;
  loadData<Data>().then(d => {
    if (d) set({ data: withBook({ ...empty(), book: undefined, ...d }), ready: true }); // 예전 단계에서 저장한 자료에 없는 칸을 채운다
    else { const d0 = fresh(); set({ data: d0, ready: true }); void saveData(d0).catch(() => set({ broken: true })); }
  }).catch(() => set({ data: fresh(), ready: true, broken: true }));
}
export const toast = (text: string) => set({ toast: { n: s.toast.n + 1, text } });
export const setFilter = (f: Partial<Filter>) => set({ filter: { ...s.filter, ...f } });
export const clearFilter = () => set({ filter: { ...NO_FILTER, q: s.filter.q } });

const hears = new Set<() => void>();
/** 사람이 고쳤을 때만 알린다(서버에서 받은 것은 알리지 않음) */
export const onChange = (f: () => void) => { hears.add(f); return () => { hears.delete(f); }; };
export const getData = () => s.data;
export async function putSynced(set: Docs, drop: string[]) {
  if (!drop.length && !Object.keys(set).length) return;
  change(d => apply(d, set, drop), true); await queue; await Promise.all(drop.filter(k => k.startsWith('m:')).map(k => dropFiles(k.slice(2)).catch(() => {})));
}
/** 백업에서 되살린 자료를 넣는다 */
export const putBack = (set: Docs) => change(d => apply(d, set, []));
/** 이 기기의 내 자료를 비운다(예시는 처음 상태로) */
export async function resetData() { const ids = s.data.models.map(m => m.id); change(() => (fresh()), true); await queue; await Promise.all(ids.map(id => dropFiles(id).catch(() => {}))); }
/** 다른 기기에서 넣은 버전의 3D 파일을 이 기기에도 넣는다 */
export async function attach(m: Model, v: Version, f: File) { await putFile(fileKey(m.id, v.v), f); forget(fileKey(m.id, v.v)); }
function change(f: (d: Data) => Data, quiet = false) {
  const data = f(s.data); set({ data });
  if (!quiet) hears.forEach(h => h());
  queue = queue.then(() => saveData(data)).catch(() => { if (!s.broken) set({ broken: true }); });
}
const edit = (id: string, f: (m: Model) => Model) => change(d => ({ ...d, models: d.models.map(m => (m.id === id ? { ...f(m), updated: Date.now() } : m)) }));

export interface Picked { file: File; ext: string; unit: Unit; stat?: MeshStat; thumb?: string }
const version = (v: string, note: string, p: Picked | null): Version =>
  ({ v, date: today(), note, ...(p && { file: { name: p.file.name, bytes: p.file.size, ext: p.ext, unit: p.unit }, stat: p.stat, thumb: p.thumb }) });
async function store(id: string, v: string, p: Picked | null) {
  if (!p) return;
  await putFile(fileKey(id, v), p.file); forget(fileKey(id, v));
  void navigator.storage?.persist?.(); // 브라우저가 공간을 비울 때 지우지 않도록 부탁
}
export async function addModel(o: { name: string; cat: string; origin: Origin; picked: Picked | null }): Promise<string> {
  const id = crypto.randomUUID(); await store(id, 'v1', o.picked);
  const m: Model = { id, name: o.name, cat: o.cat, fav: false, updated: Date.now(), listings: [], versions: [version('v1', '첫 버전', o.picked)], rights: { origin: o.origin, source: '', perms: ['허용', '미확인', '미확인', '미확인'] } };
  change(d => ({ ...d, models: [m, ...d.models] })); return id;
}
export async function addVersion(m: Model, note: string, p: Picked | null) {
  const v = nextVersionName(m); await store(m.id, v, p);
  edit(m.id, x => ({ ...x, versions: [...x.versions, version(v, note, p)] })); return v;
}
export interface BulkItem { src: string; name: string; cat: string; origin: Origin; ai: boolean; use?: string; care?: string; model?: string; versions: { note: string; picked: Picked }[] }
/** 여러 모델을 한 번에 넣는다. 도중에 저장 공간이 모자라면 이번에 넣은 파일을 모두 되돌린다 */
export async function addMany(items: BulkItem[], step: (n: number) => void) {
  const keys: string[] = [], made: Model[] = [], more = new Map<string, Version[]>(); let n = 0;
  try {
    for (const it of items) {
      const old = s.data.models.find(m => m.id === it.model), id = old?.id ?? crypto.randomUUID(); let at = old ? parseInt(nextVersionName(old).slice(1), 10) : 1; const vs: Version[] = [];
      for (const x of it.versions) { const v = `v${at++}`; await store(id, v, x.picked); keys.push(fileKey(id, v)); vs.push(version(v, x.note, x.picked)); }
      if (old) more.set(id, vs); else made.push({ id, name: it.name, cat: it.cat, fav: false, updated: Date.now() - n, listings: [], versions: vs, src: it.src, ai: it.ai || undefined, use: it.use || undefined, care: it.care || undefined, rights: { origin: it.origin, source: '', perms: ['허용', '미확인', '미확인', '미확인'] } });
      step(++n);
    }
  } catch (e) { await Promise.all(keys.map(k => dropFile(k).catch(() => {}))); throw e; }
  change(d => ({ ...d, models: [...made, ...d.models.map(m => (more.has(m.id) ? { ...m, versions: [...m.versions, ...more.get(m.id)!], updated: Date.now() } : m))] }));
  await queue; // ‘등록했어요’라고 알리기 전에 저장을 끝낸다
}
export const renameModel = (id: string, o: Pick<Model, 'name' | 'cat' | 'use' | 'care'>) => edit(id, m => ({ ...m, ...o }));
export const setRights = (id: string, rights: Rights) => edit(id, m => ({ ...m, rights }));
/** 직접 만든 여러 모델에 같은 조건을 넣는다 */
export const setPerms = (ids: string[], perms: Perm[]) => change(d => ({ ...d, models: d.models.map(m => (ids.includes(m.id) ? { ...m, rights: { ...m.rights, perms: [...perms] }, updated: Date.now() } : m)) }));
export const setHold = (id: string, hold?: string) => edit(id, m => ({ ...m, hold }));
export const saveListing = (id: string, l: Listing, was?: string) => edit(id, m => { const at = m.listings.findIndex(x => x.site === (was ?? l.site)); return { ...m, listings: at < 0 ? [...m.listings, l] : m.listings.map((x, i) => (i === at ? l : x)) }; });
export const removeListing = (id: string, site: string) => edit(id, m => ({ ...m, listings: m.listings.filter(l => l.site !== site) }));
export const toggleFav = (id: string) => change(d => ({ ...d, models: d.models.map(m => (m.id === id ? { ...m, fav: !m.fav } : m)) }));
export async function removeModel(id: string) {
  change(d => ({ ...d, models: d.models.filter(m => m.id !== id), logs: d.logs.filter(l => l.model !== id), drops: d.drops.map(x => (x.models.includes(id) ? { ...x, models: x.models.filter(m => m !== id) } : x)) })); await dropFiles(id).catch(() => {});
}
export async function removeLastVersion(m: Model) {
  const v = m.versions.at(-1)!.v; if (m.versions.length < 2) return;
  edit(m.id, x => ({ ...x, versions: x.versions.slice(0, -1) })); change(d => ({ ...d, logs: d.logs.filter(l => !(l.model === m.id && l.v === v)) }));
  forget(fileKey(m.id, v)); await dropFile(fileKey(m.id, v)).catch(() => {});
}
export const setSetup = (setup: Setup) => change(d => ({ ...d, setup }));
export function saveLog(o: Omit<PrintLog, 'id' | 'printerName'> & { id?: string }) {
  change(d => { const l: PrintLog = { ...o, id: o.id ?? crypto.randomUUID(), printerName: d.printers.find(p => p.id === o.printer)?.name ?? d.logs.find(x => x.id === o.id)?.printerName }; return { ...d, logs: addLog(d.logs, l), models: d.models.map(m => (m.id === o.model ? { ...m, updated: Date.now() } : m)) }; });
}
export const removeLog = (id: string) => change(d => ({ ...d, logs: d.logs.filter(l => l.id !== id) }));
/** 다음 화면에 한 번만 넘기는 값 */
export const pass: { tab?: '정보' | '출력' | '권리'; fix?: string; prints?: '할 것' | '기록' | '통과'; member?: '일정' | '판매' } = {};
export const saveDrop = (x: Drop) => change(d => ({ ...d, drops: d.drops.some(y => y.id === x.id) ? d.drops.map(y => (y.id === x.id ? x : y)) : [...d.drops, x] }));
export const removeDrop = (id: string) => change(d => ({ ...d, drops: d.drops.filter(x => x.id !== id) }));
export const pushBack = (id: string, models: string[]) => { const n = crypto.randomUUID(); change(d => ({ ...d, drops: postpone(d.drops, id, models, id.startsWith('ex-') ? 'ex-' + n : n) })); };
/** 서버 한 칸(1MB)에 들어가도록 큰 파일은 나눠 담는다 */
export function addSales(o: Omit<Sales, 'id' | 'kind' | 'at'>) { const out: Sales[] = []; for (let i = 0; i < o.rows.length; i += 2500) out.push({ ...o, id: crypto.randomUUID(), kind: 'sales', at: today(), rows: o.rows.slice(i, i + 2500) }); change(d => ({ ...d, sales: [...d.sales, ...out] })); }
export const removeSales = (id: string) => change(d => ({ ...d, sales: d.sales.filter(x => x.id !== id) }));
export const setRates = (rates: Data['rates']) => change(d => ({ ...d, rates }));
export const setPrinters = (printers: Data['printers']) => change(d => ({ ...d, printers }));
export const setMats = (mats: Data['mats']) => change(d => ({ ...d, mats }));
export function removeExamples() {
  const ids = s.data.models.filter(m => m.example).map(m => m.id);
  change(d => ({ ...d, examples: false, models: d.models.filter(m => !m.example), logs: d.logs.filter(l => !ids.includes(l.model)), drops: d.drops.filter(x => !x.id.startsWith('ex-')).map(x => ({ ...x, models: x.models.filter(m => !ids.includes(m)) })) }));
  ids.forEach(id => void dropFiles(id).catch(() => {}));
}
export const restoreExamples = () => change(d => {
  const e = examples(), rest = d.models.filter(m => !m.example); e.models.push(...book().filter(x => !rest.some(m => m.id === x.id)));
  return { ...d, examples: true, models: [...rest, ...e.models], logs: [...d.logs.filter(l => !l.id.startsWith('ex-')), ...e.logs], drops: [...d.drops.filter(x => !x.id.startsWith('ex-')), ...e.drops] };
});
