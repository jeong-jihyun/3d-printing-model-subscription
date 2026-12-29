import type { Data, MeshStat, Setup, Model, Perm, PrintLog, Printer, Material } from './types';
import catalog from './catalog.json';
import stats from './sample-stats.json';

export const PRINTERS: Printer[] = [{ id: 'e3', name: 'Ender-3 V3 SE', bed: [220, 220, 250] }];
export const MATS: Material[] = [{ id: 'PLA', density: 1.24, won: 20000 }, { id: 'PETG', density: 1.27, won: 24000 }, { id: 'TPU', density: 1.21, won: 33000 }];
export const SETUP: Setup = { printer: 'e3', mat: 'PLA', nozzle: 0.4, layer: 0.2, infill: 15, support: false };
/** 필요할 때 골라 넣는 재료(밀도 g/cm³, 단가는 처음 값) */
export const MORE_MATS: Material[] = [{ id: 'ABS', density: 1.04, won: 20000 }, { id: 'ASA', density: 1.07, won: 30000 }, { id: '나일론', density: 1.14, won: 50000 }, { id: 'PC', density: 1.2, won: 45000 }];
export const empty = (): Data => ({ ver: 1, models: [], logs: [], drops: [], sales: [], printers: structuredClone(PRINTERS), mats: structuredClone(MATS), setup: { ...SETUP }, examples: false, book: BOOK });

const S = stats as unknown as Record<string, MeshStat>;
const model = (id: string, name: string, cat: string, fav: boolean, vs: [string, string][], origin: Model['rights']['origin'], perms: string, listings: Model['listings'], n: number): Model => ({
  id: 'ex-' + id, name, cat, fav, example: true, updated: 1000 - n, listings,
  versions: vs.map(([date, note], i) => ({ v: `v${i + 1}`, date, note, sample: `${id}-v${i + 1}`, stat: S[`${id}-v${i + 1}`], thumb: `/img/${id}-v${i + 1}.webp` })),
  rights: { origin, source: '', perms: [...perms].map(c => (({ o: '허용', x: '금지', '?': '미확인' }) as Record<string, Perm>)[c]) },
});
const log = (i: number, m: string, v: string, printer: string, mat: string, infill: number, grams: number, mins: number, why: string, memo: string, date: string): PrintLog =>
  ({ id: 'ex-' + i, model: 'ex-' + m, v, printer, mat, nozzle: 0.4, layer: 0.2, infill, support: m === 'robot', grams, mins, ok: !why, why: why || undefined, memo, date });

/** 처음부터 보여 주는 판매용 모델. 사진과 설명만 있고 3D 파일은 없다. ID가 운영자 계정의 것과 같아서 운영자가 로그인하면 계정 것으로 바뀐다. 늘릴 때는 BOOK을 올린다 */
export const BOOK = 1;
export const book = (): Model[] => (catalog as unknown as Pick<Model, 'id' | 'name' | 'cat' | 'src' | 'use' | 'care' | 'versions'>[]).map((m, i) => ({
  ...structuredClone(m), fav: false, example: true, ai: true, updated: 900 - i, listings: [], rights: { origin: '직접 제작', source: '', perms: ['허용', '미확인', '미확인', '미확인'] },
}));
/** 예전에 저장한 자료에 새로 들어온 모델을 한 번만 더한다. 예시를 지운 사람에게는 넣지 않는다 */
export function withBook(d: Data): Data {
  if ((d.book ?? 0) >= BOOK) return d; if (!d.examples) return { ...d, book: BOOK };
  return { ...d, book: BOOK, models: [...d.models, ...book().filter(x => !d.models.some(m => m.id === x.id))] };
}
/** 예시 공개일은 늘 며칠 뒤로 보이게 한다 */
const soon = (n: number) => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export function examples(): Pick<Data, 'models' | 'logs' | 'drops'> {
  return {
    drops: [{ id: 'ex-d1', kind: 'drop', date: soon(9), title: '새해 첫 공개', models: ['ex-stand', 'ex-vase'] }],
    models: [
      model('vase', '모던 화병', '홈 데코', true, [['2026-12-02', '첫 버전'], ['2026-12-14', '목 부분을 넓힘'], ['2026-12-24', '벽 두께 1.2 → 1.8mm, 몸통을 넓힘']], '직접 제작', 'oxxo', [], 1),
      model('gear', '기어 모델', '부품', true, [['2026-11-08', '첫 버전'], ['2026-11-20', '톱니 높이 7 → 8.5mm']], '직접 제작', 'oxoo', [{ site: 'Printables', same: true, lic: 'CC BY-NC', v: 'v2', date: '2026-12-23' }, { site: 'MakerWorld', same: true, lic: 'CC BY-NC', v: 'v2', date: '2026-12-23' }, { site: 'Cults3D', same: true, lic: 'CC BY', v: 'v2', date: '2026-12-24', price: 2, cur: '€' }], 2),
      model('robot', '로봇 피규어', '피규어', false, [['2026-12-10', '첫 버전']], '리믹스', 'o???', [], 3),
      model('stand', '스마트폰 거치대', '생활용품', true, [['2026-11-28', '첫 버전'], ['2026-12-16', '등판 86 → 100mm, 받침 턱을 높임']], '직접 제작', 'ooxo', [], 4),
      model('box', '다용도 수납함', '생활용품', false, [['2026-12-22', '첫 버전']], '직접 제작', 'oxxo', [], 5),
      model('clip', '케이블 정리 클립', '생활용품', false, [['2026-11-30', '첫 버전'], ['2026-12-11', '고리 두께 2.8 → 3.5mm']], '직접 제작', 'oooo', [{ site: 'Printables', same: true, lic: 'CC BY', v: 'v2', date: '2026-12-18' }], 6),
    ],
    logs: [
      log(1, 'box', 'v1', 'e3', 'PLA', 15, 74, 205, '크기 오차', '뚜껑이 빡빡함. 틈을 0.2mm 더', '2026-12-27'), log(2, 'stand', 'v2', 'e3', 'PLA', 20, 58, 170, '', '', '2026-12-26'),
      log(3, 'gear', 'v2', 'e3', 'PETG', 25, 47, 152, '', '', '2026-12-23'), log(4, 'vase', 'v2', 'e3', 'PLA', 10, 49, 190, '층 분리', '벽이 얇아 갈라짐. 1.8mm로', '2026-12-21'),
      log(5, 'robot', 'v1', 'e3', 'PLA', 15, 63, 192, '', '', '2026-12-19'), log(6, 'clip', 'v2', 'e3', 'PLA', 20, 8, 35, '', '', '2026-12-18'),
      log(7, 'stand', 'v1', 'e3', 'PLA', 20, 51, 150, '휨', '받침 모서리가 들림. 브림 5mm', '2026-12-15'), log(8, 'vase', 'v1', 'e3', 'PLA', 10, 42, 165, '층 분리', '목 부분이 끊어짐', '2026-12-12'),
    ],
  };
}
