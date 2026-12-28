import type { Data, MeshStat, Material, Model, Printer, Version } from './types';

export type StatusName = '출력 전' | '다시 출력' | '권리 확인' | '공개 가능' | '게시됨';
export const TONE: Record<StatusName, string> = { '출력 전': '', '다시 출력': 'bad', '권리 확인': 'warn', '공개 가능': 'ok', '게시됨': 'pri' };
export const WHY: Record<string, string> = {
  '끼임': '움직이는 부분의 틈을 0.3~0.4mm로 늘려 보세요.', '휨': '브림을 켜고 베드 온도를 조금 올려 보세요.',
  '서포트': '서포트 간격을 넓히거나 놓는 방향을 바꿔 보세요.', '층 분리': '노즐 온도를 5~10℃ 올리고 팬을 줄여 보세요.',
  '크기 오차': '구멍은 0.1~0.2mm 크게 하거나 수평 확장 값을 맞춰 보세요.', '기타': '무엇이 달랐는지 메모로 남겨 두세요.',
};

export const cur = (m: Model): Version => m.versions[m.versions.length - 1];
export const logsOf = (d: Data, m: Model, v?: string) => d.logs.filter(l => l.model === m.id && (!v || l.v === v));
/** 지금 버전으로 성공한 기록이 있어야 통과다. 예전 버전의 성공은 이어받지 않는다. */
export const passed = (d: Data, m: Model) => logsOf(d, m, cur(m).v).some(l => l.ok);
export const rightsOk = (m: Model) =>
  !m.rights.perms.includes('미확인') && (m.rights.origin === '직접 제작' || m.rights.source.trim() !== '');
export function statusOf(d: Data, m: Model): StatusName {
  if (!passed(d, m)) return logsOf(d, m).length ? '다시 출력' : '출력 전';
  if (!rightsOk(m)) return '권리 확인';
  return m.listings.length ? '게시됨' : '공개 가능';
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
export const mb = (n: number) => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + 'KB' : (n / 1048576).toFixed(1) + 'MB');
