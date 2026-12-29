import { live, rightsIssues } from './rights';
import type { Data, MeshStat, Material, Model, PrintLog, Printer, Setup, Version } from './types';

export type StatusName = '보류' | '출력 전' | '다시 출력' | '권리 확인' | '공개 가능' | '게시됨';
export const TONE: Record<StatusName, string> = { '보류': 'warn', '출력 전': '', '다시 출력': 'bad', '권리 확인': 'warn', '공개 가능': 'ok', '게시됨': 'pri' };
export const WHY: Record<string, string> = {
  '끼임': '움직이는 부분의 틈을 0.3~0.4mm로 늘려 보세요.', '휨': '브림을 켜고 베드 온도를 조금 올려 보세요.',
  '서포트': '서포트 간격을 넓히거나 놓는 방향을 바꿔 보세요.', '층 분리': '노즐 온도를 5~10℃ 올리고 팬을 줄여 보세요.',
  '크기 오차': '구멍은 0.1~0.2mm 크게 하거나 수평 확장 값을 맞춰 보세요.', '기타': '무엇이 달랐는지 메모로 남겨 두세요.',
};

export const cur = (m: Model): Version => m.versions[m.versions.length - 1];
export const logsOf = (d: Data, m: Model, v?: string) => d.logs.filter(l => l.model === m.id && (!v || l.v === v));
/** 지금 버전으로 성공한 기록이 있어야 통과다. 예전 버전의 성공은 이어받지 않는다. */
export const passed = (d: Data, m: Model) => logsOf(d, m, cur(m).v).some(l => l.ok);
export const rightsOk = (m: Model) => !rightsIssues(m).length;
export function statusOf(d: Data, m: Model): StatusName {
  if (m.hold !== undefined) return '보류';
  if (!passed(d, m)) return logsOf(d, m).length ? '다시 출력' : '출력 전';
  if (!rightsOk(m)) return '권리 확인';
  return live(m).length ? '게시됨' : '공개 가능';
}
export const needPrint = (d: Data, m: Model) => ['출력 전', '다시 출력'].includes(statusOf(d, m));
/** 홈 맨 위에 보여 줄 모델: 다시 뽑을 것 → 아직 안 뽑은 것 */
export const nextModel = (d: Data) => d.models.find(m => statusOf(d, m) === '다시 출력') ?? d.models.find(m => statusOf(d, m) === '출력 전');
export const nextVersionName = (m: Model) => 'v' + (Math.max(0, ...m.versions.map(x => parseInt(x.v.slice(1), 10) || 0)) + 1);

/** 겉벽 0.8mm는 꽉 차고 속은 채움 비율만큼이라고 보고 어림한 무게(g) */
export function grams(s: MeshStat, mat: Material, infill = 15): number {
  const shell = Math.min(s.vol, s.area * 0.08);
  return (shell + ((s.vol - shell) * infill) / 100) * mat.density;
}
/** 부품마다 베드에 들어가는지 본다. 눕히지 않고 옆으로 돌리는 것까지만 허용 */
export const fitsBed = (s: MeshStat, p: Printer) =>
  s.parts.every(([x, y, z]) => z <= p.bed[2] && ((x <= p.bed[0] && y <= p.bed[1]) || (y <= p.bed[0] && x <= p.bed[1])));

export interface Filter { q: string; cat: string; status: string; ext: string; fav: boolean; sort: '최근' | '이름' }
export const NO_FILTER: Filter = { q: '', cat: '전체', status: '전체', ext: '전체', fav: false, sort: '최근' };
export const extOf = (v: Version) => (v.sample ? 'STL' : v.file ? v.file.ext.toUpperCase() : '없음');
export function find(d: Data, f: Filter): Model[] {
  const q = f.q.trim().toLowerCase();
  return d.models
    .filter(m => {
      const s = statusOf(d, m), e = extOf(cur(m));
      return (!q || m.name.toLowerCase().includes(q)) && (f.cat === '전체' || m.cat === f.cat)
        && (f.status === '전체' || (f.status === '출력 필요' ? needPrint(d, m) : s === f.status))
        && (f.ext === '전체' || e === f.ext) && (!f.fav || m.fav);
    })
    .sort((a, b) => (f.sort === '이름' ? a.name.localeCompare(b.name, 'ko') : b.updated - a.updated));
}
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const md = (s: string) => s.slice(5).replace('-', '/');
export const hm = (t: number) => `${t >= 60 ? Math.floor(t / 60) + '시간 ' : ''}${t % 60 ? (t % 60) + '분' : ''}`.trim() || '0분';
export const sizeText = (a: number[]) => a.map(n => +n.toFixed(1)).join(' × ') + ' mm';
export const mb = (n: number) => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + 'KB' : (n / 1048576).toFixed(1) + 'MB');

export const matOf = (d: Data, id: string) => d.mats.find(m => m.id === id) ?? d.mats[0];
export const printerName = (d: Data, l: Pick<PrintLog, 'printer' | 'printerName'>) => d.printers.find(p => p.id === l.printer)?.name ?? l.printerName ?? '지운 프린터';
/** 저장해 둔 설정에서 없어진 프린터·재료를 지금 있는 것으로 바꾼다 */
export const usable = (d: Data, s: Setup): Setup => ({ ...s, printer: d.printers.some(p => p.id === s.printer) ? s.printer : d.printers[0].id, mat: matOf(d, s.mat).id });
export const setupText = (s: Setup) => `노즐 ${s.nozzle} · 층 ${s.layer}mm · 채움 ${s.infill}% · 서포트 ${s.support ? '있음' : '없음'}`;
export const cost = (d: Data, mat: string, g: number) => (g * (d.mats.find(m => m.id === mat)?.won ?? 0)) / 1000;
/** 층이 노즐 지름의 80%를 넘으면 층끼리 잘 붙지 않는다 */
export const tooThick = (s: Setup) => s.layer > s.nozzle * 0.8 + 1e-9;
/** 날짜가 최근인 것부터. 같은 날이면 나중에 적은 것이 먼저 */
export const addLog = (logs: PrintLog[], l: PrintLog) => [l, ...logs.filter(x => x.id !== l.id)].sort((a, b) => b.date.localeCompare(a.date));

export function printStats(logs: PrintLog[]) {
  const ok = logs.filter(l => l.ok).length;
  return { n: logs.length, ok, mins: logs.reduce((s, l) => s + l.mins, 0), rate: logs.length ? Math.round((ok / logs.length) * 100) : null };
}
export function failReasons(logs: PrintLog[]): [string, number][] {
  const c = new Map<string, number>(); logs.forEach(l => { if (!l.ok) c.set(l.why ?? '기타', (c.get(l.why ?? '기타') ?? 0) + 1); });
  return [...c].sort((a, b) => b[1] - a[1]);
}
/** 성공한 조합 모음. 모델·버전·프린터·재료·설정이 모두 같을 때만 한 묶음이다 */
export function passes(logs: PrintLog[]): { l: PrintLog; n: number }[] {
  const g = new Map<string, { l: PrintLog; n: number }>();
  for (const l of logs) if (l.ok) { const k = JSON.stringify([l.model, l.v, l.printer, l.mat, l.nozzle, l.layer, l.infill, l.support]), x = g.get(k); if (x) x.n++; else g.set(k, { l, n: 1 }); }
  return [...g.values()];
}
export const shareText = (d: Data, l: PrintLog) =>
  `권장 출력 설정\n${printerName(d, l)} · ${l.mat} · 노즐 ${l.nozzle}mm\n층 높이 ${l.layer}mm · 채움 ${l.infill}% · 서포트 ${l.support ? '있음' : '없음'}\n${l.date} 시험 출력 성공`;
