import type { Mesh } from './build';
import type { Job, Reply } from './worker';
import { fileKey, getFile } from '../db';
import { UNITS, type Version } from '../types';

export type Loaded = Mesh & { path: Float32Array };
let w: Worker | null = null, seq = 0;
const wait = new Map<number, { ok: (m: Loaded) => void; no: (e: Error) => void }>();
function worker() {
  if (w) return w;
  w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent<Reply>) => { const { id, mesh, path, error } = e.data, q = wait.get(id); wait.delete(id); if (mesh && path) q?.ok({ ...mesh, path }); else q?.no(new Error(error ?? 'fail')); };
  w.onerror = () => { wait.forEach(q => q.no(new Error('memory'))); wait.clear(); w?.terminate(); w = null; };
  return w;
}
export const compute = (job: Job) => new Promise<Loaded>((ok, no) => { const id = ++seq; wait.set(id, { ok, no }); worker().postMessage({ id, job }, 'buf' in job ? [job.buf] : []); });

const cache = new Map<string, Promise<Loaded | null>>();
/** 버전의 3D 모양. 최근 6개만 기억해 메모리를 아낀다. 파일이 없거나 이름만 기록했으면 null */
export function meshOf(model: string, v: Version): Promise<Loaded | null> {
  if (!v.sample && !v.stat) return Promise.resolve(null);
  const k = v.sample ?? fileKey(model, v.v), hit = cache.get(k);
  if (hit) { cache.delete(k); cache.set(k, hit); return hit; }
  const p = (async () => {
    if (v.sample) return compute({ sample: v.sample });
    const f = await getFile(fileKey(model, v.v)); if (!f || !v.file) return null;
    return compute({ ext: v.file.ext, buf: await f.arrayBuffer(), scale: UNITS[v.file.unit] });
  })();
  p.catch(() => cache.delete(k)); cache.set(k, p);
  if (cache.size > 6) cache.delete(cache.keys().next().value!);
  return p;
}
export const forget = (k: string) => cache.delete(k);
export const MESH_ERROR: Record<string, string> = {
  stl: 'STL 파일을 읽지 못했어요. 다시 내보낸 파일로 해 보세요.', '3mf': '3MF 안에서 3D 모양을 찾지 못했어요.', obj: 'OBJ 파일을 읽지 못했어요.',
  big: '삼각형이 300만 개가 넘어 화면에 그릴 수 없어요. 슬라이서에서 단순화해 보세요.', memory: '파일이 커서 메모리가 부족해요. 단순화한 파일로 해 보세요.', empty: '파일 안에 3D 모양이 없어요.', bad: '파일에 잘못된 숫자가 들어 있어요.',
};
export const meshError = (e: unknown) => MESH_ERROR[(e as Error)?.message] ?? '3D 파일을 읽지 못했어요.';
