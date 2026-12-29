import { strToU8, zipSync } from 'fflate';
import { describe, expect, test } from 'vitest';
import { entryOf, parseCsv, plan, sizeOff } from '../lib/bulk';
import { PATH_A, build, outline } from '../lib/mesh/build';
import { parse3MF, parseFile, parseOBJ, parseSTL } from '../lib/mesh/parse';
import { sampleSoup } from '../lib/mesh/shapes';
import { NO_FILTER, addLog, cost, failReasons, find, fitsBed, grams, nextModel, nextVersionName, passes, printStats, printerName, shareText, statusOf, tooThick, usable } from '../lib/rules';
import { cleanUrl, listingIssues, listingNote, rightsIssues, sellText } from '../lib/rights';
import { pack, unpack } from '../lib/backup';
import { apply, plan as syncPlan, print, toDocs, type Base, type Doc, type Remote } from '../lib/sync';
import { calendar, cannotJoin, dropState, nextMonthDate, postpone } from '../lib/drops';
import { curOf, day, fresh, guess, money, month, orderOf, read, table, tops } from '../lib/sales';
import { BOOK, MATS, PRINTERS, SETUP, book, empty, examples, withBook } from '../lib/seed';
import type { Data, Drop, MeshStat, Model, Sales } from '../lib/types';

// 20×30×40 상자 (z가 위)
const V = [0, 20].flatMap(x => [0, 30].flatMap(y => [0, 40].map(z => [x, y, z])));
const F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]]);
const binary = (f = F) => { const b = new ArrayBuffer(84 + f.length * 50), v = new DataView(b); v.setUint32(80, f.length, true); f.forEach((t, i) => t.forEach((k, j) => V[k].forEach((x, a) => v.setFloat32(96 + i * 50 + j * 12 + a * 4, x, true)))); return b; };
const buf = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
const zip = (o: Record<string, string>) => { const u = zipSync(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, strToU8(v)]))); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer; };
const meshXml = `<mesh><vertices>${V.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join('')}</vertices><triangles>${F.map(t => `<triangle v1="${t[0]}" v2="${t[1]}" v3="${t[2]}"/>`).join('')}</triangles></mesh>`;
const box = (s: MeshStat, k = 1) => { expect(s.size.map(x => +x.toFixed(3))).toEqual([20 * k, 30 * k, 40 * k]); expect(s.vol).toBeCloseTo(24 * k ** 3, 3); expect(s.open).toBe(0); };

describe('3D 파일 읽기', () => {
  test('STL 바이너리', () => { const m = build(parseSTL(binary()).p); box(m.stat); expect(m.stat.area).toBeCloseTo(52, 3); expect(m.stat.tri).toBe(12); });
  test('STL 글자 방식', () => box(build(parseSTL(buf('solid a\n' + F.map(t => `facet normal 0 0 0\nouter loop\n${t.map(k => 'vertex ' + V[k].join(' ')).join('\n')}\nendloop\nendfacet`).join('\n') + '\nendsolid')).p).stat));
  test('OBJ 네모 면', () => box(build(parseOBJ(buf(V.map(v => 'v ' + v.join(' ')).join('\n') + '\nf 1 2 4 3\nf 5 7 8 6\nf 1 5 6 2\nf 3 4 8 7\nf 1 3 7 5\nf 2 6 8 4')).p).stat));
  test('3MF 단위와 이동', () => {
    const s = parse3MF(zip({ '3D/3dmodel.model': `<model unit="centimeter"><resources><object id="1" type="model">${meshXml}</object></resources><build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 5 5 0"/></build></model>` })); box(build(s.p, { parts: s.parts }).stat, 10);
  });
  test('3MF 다른 파일을 가리키는 부품 두 개, 끈 부품은 뺀다', () => {
    const s = parse3MF(zip({
      '_rels/.rels': '<Relationships><Relationship Target="/3D/3dmodel.model" Id="r" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>', '3D/Objects/a.model': `<model unit="millimeter"><resources><object id="7" type="model">${meshXml}</object></resources><build/></model>`,
      '3D/3dmodel.model': `<model unit="millimeter" xmlns:p="x"><resources><object id="2" type="model"><components><component p:path="/3D/Objects/a.model" objectid="7" transform="0 1 0 -1 0 0 0 0 1 0 0 0"/></components></object></resources><build><item objectid="2"/><item objectid="2" transform="1 0 0 0 1 0 0 0 1 100 0 0"/><item objectid="2" printable="0"/></build></model>`,
    })), m = build(s.p, { parts: s.parts }); // 90도 돌렸으므로 가로·세로가 바뀐다
    expect(m.stat.parts.map(p => p.map(Math.round))).toEqual([[30, 20, 40], [30, 20, 40]]); expect(Math.round(m.stat.size[0])).toBe(130); expect(m.stat.vol).toBeCloseTo(48, 3);
  });
  test('구멍 난 모양은 열린 모서리로 알려 준다', () => expect(build(parseSTL(binary(F.slice(1))).p).stat.open).toBe(3));
  test('잘못된 파일은 오류', () => { expect(() => parseFile('stl', buf('hello'))).toThrow(); expect(() => parseFile('3mf', buf('hello'))).toThrow(); expect(() => parseFile('step', buf('x'))).toThrow(); });
  test('노즐 길: 상자 모서리 방향이 가장 멀다', () => { const o = outline(build(parseSTL(binary()).p)); expect(Math.max(...o.slice(0, PATH_A))).toBeCloseTo(Math.hypot(10, 15), 0); expect(Math.min(...o)).toBeGreaterThan(9); });
  test('예시 화병은 닫힌 모양', () => { const s = sampleSoup('vase-v3'), m = build(s.p, { tol: 0.01 }); expect(m.stat.open).toBe(0); expect(Math.round(m.stat.size[2])).toBe(130); });
});

describe('판정 규칙', () => {
  const d = { ...empty(), ...examples() }, by = (n: string) => d.models.find(m => m.id === 'ex-' + n)!;
  test('상태', () => expect(['vase', 'gear', 'robot', 'stand', 'box', 'clip'].map(n => statusOf(d, by(n)))).toEqual(['다시 출력', '게시됨', '권리 확인', '공개 가능', '다시 출력', '게시됨']));
  test('새 버전을 만들면 예전 성공은 이어받지 않는다', () => { const m = { ...by('gear') }; m.versions = [...m.versions, { v: 'v3', date: '2026-12-28', note: '' }]; expect(statusOf(d, m)).toBe('다시 출력'); });
  test('리믹스는 원본 출처와 라이선스까지 있어야 권리 확인이 끝난다', () => { const m = structuredClone(by('robot')); m.rights.perms = ['허용', '금지', '금지', '금지']; expect(statusOf(d, m)).toBe('권리 확인'); m.rights.source = 'https://example.com'; expect(statusOf(d, m)).toBe('권리 확인'); m.rights.lic = 'CC BY'; expect(statusOf(d, m)).toBe('공개 가능'); });
  test('다음에 뽑을 모델과 버전 이름', () => { expect(nextModel(d)?.id).toBe('ex-vase'); expect(nextVersionName(by('vase'))).toBe('v4'); });
  test('무게: 얇은 벽은 부피를 넘지 않는다', () => { const s = { vol: 24, area: 52 } as MeshStat; expect(grams(s, MATS[0], 100)).toBeCloseTo(24 * 1.24, 3); expect(grams(s, MATS[0], 0)).toBeCloseTo(52 * 0.08 * 1.24, 3); expect(grams({ vol: 1, area: 100 } as MeshStat, MATS[0])).toBeCloseTo(1.24, 3); });
  test('베드: 옆으로 돌리면 들어가는 것, 높이가 넘는 것', () => { const s = (p: [number, number, number][]) => ({ parts: p }) as MeshStat, P = { ...PRINTERS[0], bed: [100, 200, 150] as [number, number, number] }; expect(fitsBed(s([[190, 90, 10]]), P)).toBe(true); expect(fitsBed(s([[50, 50, 151]]), P)).toBe(false); expect(fitsBed(s([[50, 50, 50], [201, 10, 10]]), P)).toBe(false); });
  test('찾기와 거르기', () => { expect(find(d, { ...NO_FILTER, q: '로봇' }).length).toBe(1); expect(find(d, { ...NO_FILTER, fav: true }).length).toBe(3); expect(find(d, { ...NO_FILTER, status: '출력 필요' }).length).toBe(2); expect(find(d, { ...NO_FILTER, sort: '이름' })[0].name).toBe('기어 모델'); });
});

describe('출력 기록', () => {
  const d = { ...empty(), ...examples() }, L = d.logs, base = L[1];
  test('통계', () => { expect(printStats(L)).toEqual({ n: 8, ok: 4, mins: 1259, rate: 50 }); expect(printStats([]).rate).toBeNull(); });
  test('실패 이유는 많은 순서', () => expect(failReasons(L)[0]).toEqual(['층 분리', 2]));
  test('설정이 하나라도 다르면 다른 통과 조합', () => { const x = (o: object, i: number) => ({ ...base, id: 'n' + i, ...o }); expect(passes([base, x({}, 1), x({ infill: 25 }, 2), x({ mat: 'PETG' }, 3), x({ v: 'v9' }, 4), x({ ok: false }, 5)]).map(p => p.n)).toEqual([2, 1, 1, 1]); });
  test('날짜 순서, 고치면 겹치지 않는다', () => { const a = addLog(L, { ...base, id: 'n', date: '2026-12-22' }); expect(a.map(l => l.date)).toEqual([...a.map(l => l.date)].sort().reverse()); expect(addLog(L, { ...base, mins: 1 }).length).toBe(L.length); expect(addLog(L, { ...base, id: 'n', date: L[0].date })[0].id).toBe('n'); });
  test('성공을 적으면 상태가 바뀐다', () => { const vase = d.models[0]; expect(statusOf({ ...d, logs: addLog(L, { ...base, id: 'n', model: vase.id, v: 'v3', date: '2026-12-28' }) }, vase)).toBe('공개 가능'); });
  test('지운 프린터: 기록은 이름을 지키고 설정은 있는 것으로 바꾼다', () => { const e = { ...d, printers: [{ ...PRINTERS[0], id: 'z', name: '새것' }] }; expect(printerName(e, { printer: 'e3', printerName: '옛것' })).toBe('옛것'); expect(usable(e, SETUP).printer).toBe('z'); });
  test('재료비, 두꺼운 층, 설명글', () => { expect(cost(d, 'PLA', 50)).toBe(1000); expect(tooThick({ ...SETUP, layer: 0.32 })).toBe(false); expect(tooThick({ ...SETUP, layer: 0.4 })).toBe(true); expect(shareText(d, base)).toContain('Ender-3 V3 SE · PLA · 노즐 0.4mm'); });
});

describe('권리와 게시', () => {
  const d = { ...empty(), ...examples() }, by = (n: string) => structuredClone(d.models.find(m => m.id === 'ex-' + n)!), R = (o: object) => rightsIssues({ rights: { origin: '리믹스', source: 'https://a.kr', perms: ['허용', '금지', '허용', '허용'], ...o } });
  test('원본 조건과 어긋나면 막는다', () => {
    expect(R({ lic: 'CC BY-NC' })).toEqual([]); expect(R({ lic: 'CC BY-NC', perms: ['허용', '허용', '금지', '금지'] })[0]).toContain('비영리'); expect(R({ lic: 'CC BY-ND' })[0]).toContain('공개할 수 없어요'); expect(R({ lic: '표준 라이선스 (개인용)' })[0]).toContain('공개할 수 없어요');
    expect(R({ lic: 'CC BY-SA' })[0]).toContain('같은 조건'); expect(R({ lic: 'CC BY-NC-SA' })).toEqual([]); expect(R({}).length).toBe(1); expect(R({ lic: '따로 허락받음' }).length).toBe(1); expect(R({ lic: '따로 허락받음', proof: '메일' })).toEqual([]);
  });
  test('의뢰·구매는 허락 내용까지', () => { expect(R({ origin: '의뢰·구매' }).length).toBe(1); expect(R({ origin: '의뢰·구매', proof: '계약서' })).toEqual([]); });
  test('게시한 곳의 조건이 다르면 알린다', () => { const g = by('gear'); expect(g.listings.map(l => listingIssues(g, l).length)).toEqual([0, 0, 1]); expect(listingNote(g)).toContain('Cults3D'); g.listings[2].down = true; expect(listingNote(g)).toBeNull(); g.listings[0].v = 'v1'; expect(listingNote(g)).toContain('v1'); });
  test('예전에 저장한 게시 기록도 읽는다', () => { const g = by('gear'); expect(listingIssues(g, { site: 'a', same: true })).toEqual([]); expect(listingIssues(g, { site: 'a', same: false }).length).toBe(1); });
  test('비영리 원본을 유료로 올리면 알린다', () => { const m = by('robot'); m.rights = { origin: '리믹스', source: 'x', lic: 'CC BY-NC', perms: ['허용', '금지', '허용', '허용'] }; expect(listingIssues(m, { site: 'a', same: true, lic: 'CC BY-NC', price: 3 }).length).toBe(1); });
  test('보류와 내린 글', () => { const c = by('clip'); expect(statusOf(d, { ...c, hold: '' })).toBe('보류'); c.listings[0].down = true; expect(statusOf(d, c)).toBe('공개 가능'); });
  test('주소', () => { expect(cleanUrl(' printables.com/model/1 ')).toBe('https://printables.com/model/1'); expect(cleanUrl('javascript:alert(1)')).toBeNull(); expect(cleanUrl('그냥')).toBeNull(); expect(cleanUrl('')).toBe(''); });
  test('게시할 글', () => { const t = sellText(d, { ...by('clip'), ai: true }); expect(t).toContain('권장 출력 설정'); expect(t).toContain('할 수 있어요: 개인 출력'); expect(t).toContain('AI 도구'); expect(t).not.toContain('할 수 없어요'); });
});

describe('월 공개', () => {
  const d = { ...empty(), ...examples() }, x = (o: object): Drop => ({ id: 'a', kind: 'drop', date: '2027-01-20', title: '', models: ['ex-stand'], ...o });
  test('상태', () => { expect(dropState(d, x({}), '2027-01-01')).toBe('공개 준비'); const v = x({ models: ['ex-stand', 'ex-vase'] }); expect(dropState(d, v, '2027-01-16')).toBe('준비 중'); expect(dropState(d, v, '2027-01-17')).toBe('확인 필요'); expect(dropState(d, x({ models: ['없음'] }), '2027-01-01')).toBe('모델 없음'); expect(dropState(d, x({ done: '2027-01-20' }))).toBe('게시 완료'); });
  test('권리가 불명확하거나 비영리 원본이면 넣지 못한다', () => { const m = structuredClone(d.models[2]); expect(cannotJoin(m)).toContain('권리'); m.rights = { origin: '리믹스', source: 'x', lic: 'CC BY-NC', perms: ['허용', '금지', '허용', '허용'] }; expect(cannotJoin(m)).toContain('비영리'); m.rights.lic = 'CC BY'; expect(cannotJoin(m)).toBeNull(); });
  test('다음 달로 넘기기', () => { expect(nextMonthDate('2027-01-31')).toBe('2027-02-28'); expect(nextMonthDate('2026-12-15')).toBe('2027-01-15'); const a = postpone([x({ models: ['1', '2'] })], 'a', ['2'], 'n'); expect(a.map(y => [y.date, y.models])).toEqual([['2027-01-20', ['1']], ['2027-02-20', ['2']]]); expect(a[0].log?.length).toBe(1); const b = postpone([x({ models: ['1', '2'] }), x({ id: 'b', date: '2027-02-05', models: ['2', '3'] })], 'a', ['1', '2'], 'n'); expect(b.length).toBe(2); expect(b[1].models).toEqual(['2', '3', '1']); });
  test('달력', () => { const c = calendar('2027-01'); expect(c.indexOf(1)).toBe(5); expect(c.at(-1)).toBe(31); });
});

describe('판매 집계', () => {
  const S = (o: Partial<Sales>): Sales => ({ id: 's', kind: 'sales', site: 'Cults3D', type: '모델 판매', cur: '€', name: '', at: '', rows: [], ...o });
  test('금액 읽기', () => expect(['$1,234.50', '1.234,50 €', '(3.00)', '-2', '3,5', '12,000', '무료', '₩15,000', '0'].map(money)).toEqual([1234.5, 1234.5, -3, -2, 3.5, 12000, null, 15000, 0]));
  test('날짜 읽기', () => { expect(['2026-12-28T23:10:00Z', '2026.1.5', '2026년 3월 4일', 'Dec 28, 2026 10:00 AM', '28 December 2026', '13/40/2026', 'x'].map(s => day(s))).toEqual(['2026-12-28', '2026-01-05', '2026-03-04', '2026-12-28', '2026-12-28', null, null]); expect(day('03/04/2026', '일/월')).toBe('2026-04-03'); expect(orderOf(['03/04/2026', '25/04/2026'])).toBe('일/월'); expect(orderOf(['03/25/2026'])).toBe('월/일'); expect(orderOf(['03/04/2026'])).toBeNull(); expect(orderOf(['2026-01-01'])).toBeUndefined(); });
  test('칸 짐작: 구매자 이름과 세금은 고르지 않는다', () => { const h = ['Order ID', 'Order Date', 'Buyer name', 'Model title', 'Tax', 'Gross amount', 'Platform fee', 'Quantity'], g = guess(h); expect([g.order, g.date, g.title, g.gross, g.fee, g.qty, g.refund]).toEqual([0, 1, 3, 5, 6, 7, -1]); const k = guess(['판매일자', '상품명', '판매금액', '수수료', '구매자']); expect([k.date, k.title, k.gross, k.fee]).toEqual([0, 1, 2, 3]); });
  test('정산액만 있는 표', () => expect(guess(['Date', 'Model', 'Net earnings']).gross).toBe(2));
  test('환불만 있는 줄은 건수와 수수료 미입력에서 뺀다', () => { const d = { ...empty(), sales: [S({ rows: [{ d: '2026-12-01', t: 'A', g: 5, f: 1 }, { d: '2026-12-02', t: 'A', g: 0, r: 5 }] })] }; expect(month(d, '2026-12').list[0]).toMatchObject({ n: 1, noFee: 0, refund: 5 }); });
  test('세미콜론과 따옴표', () => expect(table('a;b\r\n"x;1";"2,5"\r\n')).toEqual([['a', 'b'], ['x;1', '2,5']]));
  test('앞에 안내 문구가 있어도 구분 기호를 찾는다', () => expect(table('My report, 2026\n\nDate;Item;Amount\n2026-01-01;A;"3,50"\n').at(-1)).toEqual(['2026-01-01', 'A', '3,50']));
  test('줄 읽기: 음수는 환불, 없는 수수료는 비워 둔다', () => { const m = { date: 0, title: 1, gross: 2, fee: 3, refund: -1, qty: -1, order: -1 }, r = read([['2026-12-01', 'A', '5', '-1'], ['2026-12-02', 'A', '-5', ''], ['합계', '', '0', '']], m, '월/일', false); expect(r).toEqual({ rows: [{ d: '2026-12-01', t: 'A', g: 5, f: 1 }, { d: '2026-12-02', t: 'A', g: 0, r: 5 }], bad: 1 }); expect(read([['2026-12-01', 'A', '5', '']], m, '월/일', true).rows[0].f).toBe(0); });
  test('같은 파일을 다시 넣어도 겹치지 않고, 같은 날 똑같은 판매는 살린다', () => { const a = { d: '2026-12-01', t: 'A', g: 5 }, b = { d: '2026-12-02', t: 'B', g: 3 }, old = [S({ rows: [a, a] })]; expect(fresh(old, 'Cults3D', '모델 판매', '€', [a, a])).toEqual([]); expect(fresh(old, 'Cults3D', '모델 판매', '€', [a, a, a, b])).toEqual([a, b]); expect(fresh(old, 'Printables', '모델 판매', '€', [a]).length).toBe(1); });
  test('월 요약: 환율이 없으면 합치지 않는다', () => { const d = { ...empty(), ...examples(), sales: [S({ rows: [{ d: '2026-12-05', t: 'A', g: 10, f: 2 }, { d: '2026-12-06', t: 'A', g: 10 }, { d: '2026-11-06', t: 'B', g: 99 }] })] }, m = month(d, '2026-12'); expect(m.won).toBeNull(); expect(m.need).toEqual(['€']); expect(m.noFee).toBe(1); const w = month({ ...d, rates: { '€': 1600, date: '' } }, '2026-12'); expect(w.won).toBe(Math.round(18 * 1600 - w.mat)); expect(w.mat).toBeGreaterThan(0); expect(tops(d.sales, '2026-12')).toEqual([{ t: 'A', cur: '€', n: 2, gross: 20 }]); });
  test('돈 단위', () => expect(['Amount (USD)', '€ 3', '₩100', 'CA$'].map(curOf)).toEqual(['$', '€', '원', null]));
});

describe('백업', () => {
  const id = '00000000-0000-4000-8000-00000000000a', m = (o: object): Model => ({ ...examples().models[3], id, name: '내 것', example: undefined, updated: 5, ...o }), d = { ...empty(), ...examples() };
  test('받았다가 넣으면 그대로, 예시는 빠진다', () => { const a = { ...d, models: [m({}), ...d.models], drops: [{ id, kind: 'drop' as const, date: '2027-01-01', title: '', models: [id] }] }, r = unpack(d, pack(a, ''))!; expect([r.models, r.others]).toEqual([1, 1]); const b = apply(d, r.set, []); expect(b.models.length).toBe(7); expect(b.drops.length).toBe(2); expect(b.logs.length).toBe(8); });
  test('더 나중에 고친 것과 지금 있는 것을 지킨다', () => { const now = { ...d, models: [m({ name: '새 이름', updated: 9 })], printers: [{ ...PRINTERS[0], name: '내 프린터' }] }, r = unpack(now, pack({ ...d, models: [m({})] }, ''))!, b = apply(now, r.set, []); expect(b.models[0].name).toBe('새 이름'); expect(b.printers.map(p => p.name)).toEqual(['내 프린터']); const c = unpack(d, pack(now, ''))!; expect(apply(d, c.set, []).printers[0].name).toBe('내 프린터'); });
  test('다른 파일과 망가진 칸은 넣지 않는다', () => { expect(unpack(d, 'x')).toBeNull(); expect(unpack(d, '{"a":1}')).toBeNull(); expect(unpack(d, JSON.stringify({ app: 'layer-works-backup', docs: { ['m:' + id]: { id }, __proto__x: {}, ['l:' + id]: null } }))).toEqual({ set: {}, models: 0, others: 0 }); });
});

describe('한꺼번에 등록', () => {
  const f = (...n: string[]) => n.map(name => ({ name })), rows = parseCsv('\uFEFF번호,폴더,모델명,분류,만든방법,버전,버전설명,가로,세로,높이,AI사용\r\n01,01_clip,"클립, 5칸",생활용품,직접 제작,v1,"첫 ""버전""",80,22,18,예\r\n02,02_pot,화분,없는분류,,v1,,,,,\r\n');
  test('CSV 따옴표와 쉼표', () => { expect(rows.length).toBe(2); expect(rows[0]['모델명']).toBe('클립, 5칸'); expect(rows[0]['버전설명']).toBe('첫 "버전"'); });
  test('파일 이름 풀기', () => { expect(entryOf('a/01_cable-clip_v2_a-body.STL')).toMatchObject({ key: '01_cable-clip', ver: 2, part: 'a-body', ext: 'stl' }); expect(entryOf('그냥.stl')).toMatchObject({ key: '그냥', ver: 1, part: '' }); });
  test('같은 버전은 3MF 하나만, 버전은 순서대로', () => { const p = plan(f('01_clip_v2.stl', '01_clip_v1.stl', '01_clip_v1.3mf', '01_clip_v1.png', '02_pot_v1_a.stl', '02_pot_v1_b.stl', '02_pot_v1.3mf'), rows, []); expect(p.map(x => [x.name, x.versions.map(v => v.file.name)])).toEqual([['클립, 5칸', ['01_clip_v1.3mf', '01_clip_v2.stl']], ['화분', ['02_pot_v1.3mf']]]); expect(p[0]).toMatchObject({ cat: '생활용품', ai: true }); expect(p[1].cat).toBe('기타'); expect(p[0].versions[0].size).toEqual([80, 22, 18]); });
  test('3MF가 없으면 부품마다 따로', () => expect(plan(f('02_pot_v1_a.stl', '02_pot_v1_b.stl'), rows, []).map(x => x.name)).toEqual(['화분 a', '화분 b']));
  test('이미 있는 버전은 빼고 새 버전만', () => { const m = { ...examples().models[0], src: '01_clip', versions: [{ v: 'v1', date: '', note: '', file: { name: '01_clip_v1.stl', bytes: 1, ext: 'stl', unit: 'mm' as const } }] }, p = plan(f('01_clip_v1.stl', '01_clip_v2.stl'), rows, [m])[0]; expect(p.have).toBe(1); expect(p.versions.map(v => v.file.name)).toEqual(['01_clip_v2.stl']); expect(p.model).toBe(m); expect(p.same.map(x => [x.v, x.file.name])).toEqual([['v1', '01_clip_v1.stl']]); });
  test('쓰임과 주의사항도 가져온다', () => { const p = plan(f('09_a_v1.stl'), parseCsv('번호,폴더,모델명,쓰임,주의사항\n09,09_a,가,나,다\n'), [])[0]; expect([p.use, p.care]).toEqual(['나', '다']); });
  test('목록과 크기 비교', () => { expect(sizeOff([80, 22, 18], [80.3, 22, 18])).toBe(false); expect(sizeOff([80, 22, 18], [81, 22, 18])).toBe(true); expect(sizeOff(undefined, [1, 1, 1])).toBe(false); });
});

describe('기기끼리 맞추기', () => {
  // 서버 흉내: 번호가 맞을 때만 고친다
  class Server { rows: Remote = {}; put(k: string, data: Doc | null, rev: number) { const r = this.rows[k]; if ((r?.rev ?? 0) !== rev) return null; this.rows[k] = { rev: rev + 1, data: data && JSON.parse(JSON.stringify(data)) }; return rev + 1; } }
  class Device { d: Data = { ...empty(), ...examples(), examples: true }; base: Base = {}; constructor(public s: Server) {}
    sync() { const p = syncPlan(toDocs(this.d), this.base, structuredClone(this.s.rows)); this.d = apply(this.d, p.set, p.drop); this.base = p.base; for (const x of p.push) { const r = this.s.put(x.key, x.data, x.rev); if (r) this.base[x.key] = { rev: r, h: print(x.data) }; } return p; } }
  const model = (id: string, name: string, updated = 1): Model => ({ ...examples().models[0], id, name, updated, example: undefined, versions: [{ v: 'v1', date: '2026-12-28', note: '첫 버전' }] }), names = (x: Device) => x.d.models.filter(m => !m.example).map(m => m.name).sort();
  const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', two = () => { const s = new Server(), a = new Device(s), b = new Device(s); a.d.models.unshift(model(A, '하나')); a.sync(); b.sync(); return { s, a, b }; };
  test('예시는 올리지 않고 내 것만 다른 기기로 간다', () => { const { s, a, b } = two(); expect(Object.keys(s.rows).sort()).toEqual(['m:' + A, 'set']); expect(names(b)).toEqual(['하나']); expect(a.sync().push).toEqual([]); expect(b.sync()).toMatchObject({ push: [], set: {}, drop: [] }); });
  test('지우면 다른 기기에서도 지워진다', () => { const { a, b } = two(); b.d.models = b.d.models.filter(m => m.id !== A); b.sync(); a.sync(); expect(names(a)).toEqual([]); expect(a.sync().push).toEqual([]); });
  test('한쪽이 지우고 한쪽이 고치면 고친 것을 살린다', () => { const { a, b } = two(); b.d.models = b.d.models.filter(m => m.id !== A); a.d.models = a.d.models.map(m => (m.id === A ? { ...m, name: '고침', updated: 9 } : m)); a.sync(); b.sync(); a.sync(); expect(names(a)).toEqual(['고침']); expect(names(b)).toEqual(['고침']); });
  test('양쪽에서 버전을 더하면 둘 다 남고 이름은 나중 것', () => { const { a, b } = two(), add = (x: Device, v: string, name: string, updated: number) => { x.d.models = x.d.models.map(m => (m.id === A ? { ...m, name, updated, versions: [...m.versions, { v, date: '', note: v }] } : m)); }; add(a, 'v2', '가', 5); add(b, 'v3', '나', 7); a.sync(); b.sync(); a.sync(); for (const x of [a, b]) { const m = x.d.models.find(y => y.id === A)!; expect(m.name).toBe('나'); expect(m.versions.map(v => v.v)).toEqual(['v1', 'v2', 'v3']); } expect(b.sync().push).toEqual([]); });
  test('새 기기를 이을 때 서버의 프린터 설정이 이긴다', () => { const { a, s } = two(); a.d.printers = [{ id: 'p', name: '내 것', bed: [1, 1, 1] }]; a.sync(); const c = new Device(s); c.d.models.unshift(model(B, '둘')); c.sync(); a.sync(); expect(c.d.printers.map(p => p.name)).toEqual(['내 것']); expect(names(a)).toEqual(['둘', '하나']); });
  test('서버가 비워졌으면 다시 올린다', () => { const { a, s } = two(); s.rows = {}; expect(a.sync().push.length).toBe(2); expect(names(a)).toEqual(['하나']); });
  test('공개 일정과 판매, 환율도 오가고 지워진다', () => { const { a, b } = two(); a.d.drops.push({ id: B, kind: 'drop', date: '2027-01-01', title: '', models: [A] }); a.d.sales.push({ id: A, kind: 'sales', site: 'x', type: '멤버십', cur: '$', name: '', at: '', rows: [] }); a.d.rates = { $: 1400, date: '2026-12-28' }; a.sync(); b.sync(); expect(b.d.drops.map(x => x.id)).toContain(B); expect(b.d.sales.length).toBe(1); expect(b.d.rates?.$).toBe(1400); expect(b.d.logs.length).toBe(8); expect(b.sync().push).toEqual([]); b.d.drops = b.d.drops.filter(x => x.id !== B); b.d.sales = []; b.sync(); a.sync(); expect(a.d.sales).toEqual([]); expect(a.d.drops.map(x => x.id)).toEqual(['ex-d1']); });
  test('칸 순서가 달라도 같은 내용', () => { expect(print({ a: 1, b: [{ c: 1, d: undefined }] })).toBe(print({ b: [{ c: 1 }], a: 1 })); expect(print(null)).toBe(''); });
});

describe('처음부터 보이는 판매용 모델', () => {
  const b = book(), old = { ...empty(), ...examples(), examples: true, book: undefined };
  test('80종이고 ID·사진이 겹치지 않으며 서버에 올리지 않는다', () => { expect(b.length).toBe(80); expect(new Set(b.map(m => m.id)).size).toBe(80); expect(new Set(b.map(m => m.versions.at(-1)!.thumb)).size).toBe(80); expect(Object.keys(toDocs({ ...empty(), models: b }))).toEqual(['set']); });
  test('예전 자료에 한 번만 더하고, 이미 있는 모델은 그대로 둔다', () => {
    const mine: Model = { ...b[0], name: '내가 고친 이름', example: undefined }, d = withBook({ ...old, models: [...old.models, mine] });
    expect(d.models.length).toBe(86); expect(d.models.find(m => m.id === mine.id)!.name).toBe('내가 고친 이름'); expect(d.book).toBe(BOOK); expect(withBook({ ...d, models: [] }).models.length).toBe(0);
  });
  test('예시를 지운 사람에게는 다시 넣지 않는다', () => expect(withBook({ ...empty(), examples: false, book: undefined }).models.length).toBe(0));
  test('운영자가 로그인하면 계정 것으로 바뀐다', () => { const d = withBook(old), m: Model = { ...b[3], name: '계정 것', example: undefined }, r = apply(d, { ['m:' + m.id]: m }, []); expect(r.models.length).toBe(86); expect(r.models.find(x => x.id === m.id)!.example).toBeUndefined(); });
});
