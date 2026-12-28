/** 기기 안 저장소(IndexedDB). 3단계에서 로그인 저장이 붙어도 3D 원본은 여기에 남는다. */
let db: Promise<IDBDatabase> | null = null;
const open = () => (db ??= new Promise((ok, no) => {
  const r = indexedDB.open('layer-works', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('data'); r.result.createObjectStore('files'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); };
}));
async function run<T>(store: 'data' | 'files', mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await open()).transaction(store, mode), q = f(t.objectStore(store));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error ?? q.error); });
}
export const loadData = <T,>() => run<T | undefined>('data', 'readonly', s => s.get('main'));
export const saveData = (v: unknown) => run('data', 'readwrite', s => s.put(v, 'main'));
export const loadSync = <T,>() => run<T | undefined>('data', 'readonly', s => s.get('sync'));
export const saveSync = (v: unknown) => run<unknown>('data', 'readwrite', s => (v ? s.put(v, 'sync') : s.delete('sync')) as IDBRequest<unknown>);
export const allFiles = () => run('files', 'readonly', s => s.getAllKeys());
export const fileKey = (model: string, v: string) => `${model}/${v}`;
export const getFile = (k: string) => run<Blob | undefined>('files', 'readonly', s => s.get(k));
export const putFile = (k: string, b: Blob) => run('files', 'readwrite', s => s.put(b, k));
export const dropFiles = (model: string) => run('files', 'readwrite', s => s.delete(IDBKeyRange.bound(model + '/', model + '/\uffff')));
export const dropFile = (k: string) => run('files', 'readwrite', s => s.delete(k));
