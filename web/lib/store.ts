'use client';
import { useSyncExternalStore } from 'react';
import { dropFile, dropFiles, fileKey, loadData, putFile, saveData } from './db';
import { forget } from './mesh/client';
import { NO_FILTER, addLog, nextVersionName, today, type Filter } from './rules';
import { empty, examples } from './seed';
import type { Data, MeshStat, Model, Origin, PrintLog, Setup, Unit, Version } from './types';

interface State { data: Data; ready: boolean; broken: boolean; filter: Filter; toast: { n: number; text: string } }
let s: State = { data: empty(), ready: false, broken: false, filter: NO_FILTER, toast: { n: 0, text: '' } };
const subs = new Set<() => void>(), first = s;
const set = (p: Partial<State>) => { s = { ...s, ...p }; subs.forEach(f => f()); };
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => s, () => first);

let started = false, queue: Promise<unknown> = Promise.resolve();
export function start() {
  if (started) return; started = true;
  loadData<Data>().then(d => {
    if (d) set({ data: { ...empty(), ...d }, ready: true }); // 예전 단계에서 저장한 자료에 없는 칸을 채운다
    else { const d0 = { ...empty(), ...examples(), examples: true }; set({ data: d0, ready: true }); void saveData(d0).catch(() => set({ broken: true })); }
  }).catch(() => set({ data: { ...empty(), ...examples(), examples: true }, ready: true, broken: true }));
}
export const toast = (text: string) => set({ toast: { n: s.toast.n + 1, text } });
export const setFilter = (f: Partial<Filter>) => set({ filter: { ...s.filter, ...f } });
export const clearFilter = () => set({ filter: { ...NO_FILTER, q: s.filter.q } });

function change(f: (d: Data) => Data) {
  const data = f(s.data); set({ data });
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
export const renameModel = (id: string, o: Pick<Model, 'name' | 'cat'>) => edit(id, m => ({ ...m, ...o }));
export const toggleFav = (id: string) => change(d => ({ ...d, models: d.models.map(m => (m.id === id ? { ...m, fav: !m.fav } : m)) }));
export async function removeModel(id: string) {
  change(d => ({ ...d, models: d.models.filter(m => m.id !== id), logs: d.logs.filter(l => l.model !== id) })); await dropFiles(id).catch(() => {});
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
export const pass: { tab?: '정보' | '출력' | '권리'; fix?: string; prints?: string } = {};
export const setPrinters = (printers: Data['printers']) => change(d => ({ ...d, printers }));
export const setMats = (mats: Data['mats']) => change(d => ({ ...d, mats }));
export function removeExamples() {
  const ids = s.data.models.filter(m => m.example).map(m => m.id);
  change(d => ({ ...d, examples: false, models: d.models.filter(m => !m.example), logs: d.logs.filter(l => !ids.includes(l.model)) }));
  ids.forEach(id => void dropFiles(id).catch(() => {}));
}
export const restoreExamples = () => change(d => {
  const e = examples(), rest = d.models.filter(m => !m.example);
  return { ...d, examples: true, models: [...rest, ...e.models], logs: [...d.logs.filter(l => !l.id.startsWith('ex-')), ...e.logs] };
});
