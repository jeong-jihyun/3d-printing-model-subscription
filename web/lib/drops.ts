import { listingNote, rightsIssues } from './rights';
import { cur, statusOf, today } from './rules';
import type { Data, Drop, Model } from './types';

/** 공개 며칠 전까지 준비를 끝낼지 */
export const READY_BY = 3;
export const daysTo = (date: string, from = today()) => Math.round((Date.parse(date) - Date.parse(from)) / 86400000);
export const dday = (n: number) => (n === 0 ? '오늘' : n > 0 ? `D-${n}` : `${-n}일 지남`);
/** 월 공개에 넣을 수 없는 까닭. 권리가 불명확하거나 원본이 비영리인 모델은 넣지 않는다 */
export function cannotJoin(m: Model): string | null {
  if (m.hold !== undefined) return '공개 보류 중'; if (rightsIssues(m).length) return '권리 확인이 먼저예요';
  return m.rights.origin === '리믹스' && /-NC/.test(m.rights.lic ?? '') ? '원본이 비영리라 유료 멤버십에 넣을 수 없어요' : null;
}
/** 아직 공개할 수 없는 까닭. 비어 있으면 준비가 끝난 모델 */
export const notReady = (d: Data, m: Model): string | null => cannotJoin(m) ?? (['출력 전', '다시 출력'].includes(statusOf(d, m)) ? `${cur(m).v} 시험 출력 성공이 필요해요` : null);
export const dropModels = (d: Data, x: Drop) => x.models.map(id => d.models.find(m => m.id === id)).filter(m => !!m);
export type DropState = '게시 완료' | '모델 없음' | '공개 준비' | '확인 필요' | '준비 중';
export const DROP_TONE: Record<DropState, string> = { '게시 완료': 'pri', '모델 없음': '', '공개 준비': 'ok', '확인 필요': 'bad', '준비 중': 'warn' };
export function dropState(d: Data, x: Drop, now = today()): DropState {
  if (x.done) return '게시 완료'; const ms = dropModels(d, x); if (!ms.length) return '모델 없음';
  return ms.every(m => !notReady(d, m)) ? '공개 준비' : daysTo(x.date, now) <= READY_BY ? '확인 필요' : '준비 중';
}
export const sortDrops = (a: Drop[]) => [...a].sort((x, y) => x.date.localeCompare(y.date));
export const nextDrop = (d: Data) => sortDrops(d.drops).find(x => !x.done);
export const addMonth = (ym: string, n: number) => { const [y, m] = ym.split('-').map(Number), k = y * 12 + m - 1 + n; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`; };
export const lastDay = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
/** 다음 달 같은 날(없으면 그 달 마지막 날) */
export const nextMonthDate = (date: string) => { const ym = addMonth(date.slice(0, 7), 1); return `${ym}-${String(Math.min(+date.slice(8), lastDay(ym))).padStart(2, '0')}`; };
/** 준비가 안 된 모델을 다음 달 공개로 옮긴다. 다음 달 공개가 있으면 거기에 더한다 */
export function postpone(drops: Drop[], id: string, models: string[], newId: string): Drop[] {
  const x = drops.find(y => y.id === id); if (!x || !models.length) return drops;
  const date = nextMonthDate(x.date), to = sortDrops(drops).find(y => !y.done && y.date.startsWith(date.slice(0, 7))), why = `${models.length}개를 ${+date.slice(5, 7)}월로 넘김(준비가 덜 됨)`;
  const rest = drops.map(y => (y.id === id ? { ...y, models: y.models.filter(m => !models.includes(m)), log: [...(y.log ?? []), `${today()} ${why}`] } : y.id === to?.id ? { ...y, models: [...new Set([...y.models, ...models])] } : y));
  return to ? rest : [...rest, { id: newId, kind: 'drop', date, title: '', models: [...models] }];
}
/** 달력 칸: 일요일부터. 빈칸은 0 */
export function calendar(ym: string): number[] { const first = new Date(ym + '-01T00:00:00Z').getUTCDay(), n = lastDay(ym); return [...Array(first).fill(0), ...Array.from({ length: n }, (_, i) => i + 1)]; }
export const listingWarn = listingNote;
