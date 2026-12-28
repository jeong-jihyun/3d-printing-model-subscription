import { empty } from './seed';
import { merge, print, toDocs, type Doc, type Docs } from './sync';
import type { Data } from './types';

const MARK = 'layer-works-backup', KEY = /^(set|[ml]:[0-9a-f-]{36})$/;
/** 3D 원본을 뺀 내 자료 전부. 예시는 넣지 않는다 */
export const pack = (d: Data, at: string) => JSON.stringify({ app: MARK, ver: 1, at, docs: toDocs(d) });
const arr = Array.isArray, str = (x: unknown) => typeof x === 'string';
/** 화면이 멈추지 않을 만큼만 모양을 확인한다 */
function good(k: string, v: unknown): v is Doc {
  if (!v || typeof v !== 'object') return false; const x = v as Record<string, unknown>;
  if (k === 'set') return arr(x.printers) && x.printers.length > 0 && arr(x.mats) && x.mats.length > 0 && !!x.setup;
  if (x.id !== k.slice(2)) return false;
  if (k.startsWith('m:')) { const r = x.rights as { perms?: unknown } | undefined; return str(x.name) && arr(x.versions) && x.versions.length > 0 && arr(x.listings) && arr(r?.perms) && r.perms.length === 4; }
  return x.kind === 'drop' ? str(x.date) && arr(x.models) : x.kind === 'sales' ? arr(x.rows) : str(x.model) && str(x.v) && str(x.date);
}
/** 백업 파일을 지금 자료와 합친 결과. 같은 모델은 나중에 고친 쪽을 쓰고, 지금 있는 것은 지우지 않는다. 설정은 한 번도 고치지 않았을 때만 백업 것을 쓴다. 다른 파일이면 null */
export function unpack(d: Data, text: string): { set: Docs; models: number; others: number } | null {
  let j: { app?: string; docs?: Record<string, unknown> }; try { j = JSON.parse(text); } catch { return null; } if (j?.app !== MARK || !j.docs || typeof j.docs !== 'object') return null;
  const now = toDocs(d), set: Docs = {}; let models = 0, others = 0;
  for (const [k, v] of Object.entries(j.docs)) { if (!KEY.test(k) || !good(k, v)) continue; const mine = now[k]; if (k === 'set') { set[k] = print(mine) === print(toDocs(empty()).set) ? v : merge(k, mine, v, false); continue; } if (mine && !k.startsWith('m:')) continue; set[k] = mine ? merge(k, mine, v, false) : v; if (k.startsWith('m:')) models++; else others++; }
  return { set, models, others };
}
