import { cost } from './rules';
import type { Cur, Data, SaleRow, Sales } from './types';

/** CSV를 줄과 칸으로 나눈다. 쉼표, 세미콜론, 탭을 스스로 알아본다 */
export function table(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, ''), head = t.split('\n').slice(0, 20).join('\n').replace(/"[^"]*"/g, ''), n = (c: string) => head.split(c).length, sep = [',', ';', '\t'].sort((a, b) => n(b) - n(a))[0];
  const rows: string[][] = [[]]; let cell = '', q = false; const end = () => { rows[rows.length - 1].push(cell.trim()); cell = ''; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += c; i++; } else q = false; }
    else if (c === '"' && !cell.trim()) { q = true; cell = ''; } else if (c === sep) end(); else if (c === '\n') { end(); rows.push([]); } else if (c !== '\r') cell += c;
  }
  end(); return rows.filter(r => r.some(Boolean));
}
export const FIELDS = { date: '날짜', title: '모델 이름', gross: '판매 금액', fee: '수수료', refund: '환불', qty: '수량', order: '주문 번호' } as const;
export type Field = keyof typeof FIELDS;
/** 어느 칸이 무엇인지. -1은 없음 */
export type Map_ = Record<Field, number>;
const LIKE: Record<Field, RegExp> = { date: /date|created|paid at|time|날짜|일자|일시/i, title: /model|title|product|item|design|creation|^name$|모델|상품|제목|작품/i, gross: /gross|amount|price|total|revenue|sales?$|subtotal|금액|매출|판매가|판매액/i, fee: /fee|commission|수수료/i, refund: /refund|환불/i, qty: /qty|quantity|units|수량|개수/i, order: /order|transaction|invoice|주문|거래/i };
export function guess(head: string[]): Map_ {
  const used = new Set<number>(), out = {} as Map_, bad: Partial<Record<Field, RegExp>> = { title: /user|buyer|customer|구매자|\bid\b/i, gross: /fee|tax|vat|refund|세금|수수료|환불/i, date: /update/i, order: /date|total|amount|status|날짜|금액|상태/i };
  for (const f of ['date', 'fee', 'refund', 'qty', 'title', 'gross', 'order'] as Field[]) { const i = head.findIndex((h, k) => !used.has(k) && LIKE[f].test(h) && !bad[f]?.test(h)); out[f] = i; if (i >= 0) used.add(i); }
  if (out.gross < 0) out.gross = head.findIndex((h, k) => !used.has(k) && /net|earning|payout|정산|수익/i.test(h));
  return out;
}
/** "$1,234.50", "1.234,50 €", "(3.00)" 를 숫자로 */
export function money(s: string): number | null {
  let t = s.replace(/[^\d.,()\-−]/g, '').replace('−', '-'); if (!/\d/.test(t)) return null; const neg = /^\(.*\)$/.test(t) || t.includes('-'); t = t.replace(/[()-]/g, '');
  const c = t.lastIndexOf(','), p = t.lastIndexOf('.');
  if (c >= 0 && p >= 0) t = c > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); else if (c >= 0) t = /^\d{1,3}(,\d{3})+$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.'); else if ((t.match(/\./g) ?? []).length > 1) t = t.replace(/\./g, '');
  const n = parseFloat(t); return Number.isFinite(n) ? (neg ? -n : n) : null;
}
export const curOf = (s: string): Cur | null => (/€|eur/i.test(s) ? '€' : /₩|원|krw/i.test(s) ? '원' : /(^|[^a-z])\$|usd/i.test(s) ? '$' : null);
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), iso = (y: number, m: number, d: number) => { const x = new Date(Date.UTC(y, m - 1, d)); return y > 1999 && y < 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null; };
/** 월/일 순서를 글자만으로 알 수 없는 날짜(03/04/2026)인지 */
const slash = (s: string) => /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s);
export type Order = '월/일' | '일/월';
/** 날짜 칸 전체를 보고 순서를 정한다. 끝까지 모르면 null */
export function orderOf(list: string[]): Order | null | undefined { const m = list.map(slash).filter(x => !!x); if (!m.length) return undefined; return m.some(x => +x[1] > 12) ? '일/월' : m.some(x => +x[2] > 12) ? '월/일' : null; }
export function day(s: string, order: Order = '월/일'): string | null {
  let m = /(\d{4})[-./년\s]{1,3}(\d{1,2})[-./월\s]{1,3}(\d{1,2})/.exec(s); if (m) return iso(+m[1], +m[2], +m[3]);
  m = slash(s); if (m) return order === '월/일' ? iso(+m[3], +m[1], +m[2]) : iso(+m[3], +m[2], +m[1]);
  const w = /([a-z]{3})[a-z]*\.?/i.exec(s.replace(/^\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?/i, '')), mo = w ? MON.indexOf(w[1].toLowerCase()) + 1 : 0, y = /\b(20\d\d)\b/.exec(s), d = /\b(\d{1,2})(st|nd|rd|th)?\b/i.exec(s);
  return mo && y && d ? iso(+y[1], mo, +d[1]) : null;
}
const r2 = (n: number) => Math.round(n * 100) / 100;
export interface Read { rows: SaleRow[]; bad: number }
/** net = 금액 칸이 이미 수수료를 뺀 값. 음수 금액은 환불로 본다. 구매자 정보는 읽지 않는다 */
export function read(body: string[][], map: Map_, order: Order, net: boolean): Read {
  const rows: SaleRow[] = []; let bad = 0; const at = (r: string[], f: Field) => (map[f] >= 0 ? r[map[f]] ?? '' : '');
  for (const r of body) {
    const d = day(at(r, 'date'), order), g = money(at(r, 'gross')); if (!d || g === null) { bad++; continue; }
    const fee = money(at(r, 'fee')), back = money(at(r, 'refund')), q = money(at(r, 'qty')), o = at(r, 'order').slice(0, 60);
    const x: SaleRow = { d, t: at(r, 'title').slice(0, 100), g: g < 0 ? 0 : r2(g) }; if (q && q !== 1) x.q = q; if (net) x.f = 0; else if (fee !== null) x.f = r2(Math.abs(fee)); const ref = Math.abs(back ?? 0) + (g < 0 ? -g : 0); if (ref) x.r = r2(ref); if (o) x.o = o; rows.push(x);
  }
  return { rows, bad };
}
const sig = (x: SaleRow) => JSON.stringify([x.o ?? '', x.d, x.t, x.q ?? 1, x.g, x.r ?? 0]);
/** 이미 넣은 줄을 뺀다. 주문 번호가 없으면 같은 날 똑같은 판매가 여러 번일 수 있어 개수로 견준다 */
export function fresh(sales: Sales[], site: string, type: Sales['type'], cur: Cur, rows: SaleRow[]): SaleRow[] {
  const have = new Map<string, number>(); for (const s of sales) if (s.site === site && s.type === type && s.cur === cur) for (const x of s.rows) have.set(sig(x), (have.get(sig(x)) ?? 0) + 1);
  return rows.filter(x => { const k = sig(x), n = have.get(k) ?? 0; if (!n) return true; have.set(k, n - 1); return false; });
}
/** 환불만 적힌 줄은 판매 건수로 세지 않는다 */
const sold = (x: SaleRow) => (x.r && !x.g ? 0 : x.q ?? 1);
export interface Sum { cur: Cur; site: string; type: Sales['type']; n: number; gross: number; refund: number; fee: number; noFee: number }
export function sums(sales: Sales[], ym: string): Sum[] {
  const g = new Map<string, Sum>();
  for (const s of sales) for (const x of s.rows) if (x.d.startsWith(ym)) { const k = [s.site, s.type, s.cur].join('|'), a = g.get(k) ?? { cur: s.cur, site: s.site, type: s.type, n: 0, gross: 0, refund: 0, fee: 0, noFee: 0 }; a.n += sold(x); a.gross = r2(a.gross + x.g); a.refund = r2(a.refund + (x.r ?? 0)); a.fee = r2(a.fee + (x.f ?? 0)); if (x.f === undefined && x.g > 0) a.noFee++; g.set(k, a); }
  return [...g.values()].sort((a, b) => b.gross - a.gross);
}
export function tops(sales: Sales[], ym: string): { t: string; cur: Cur; n: number; gross: number }[] {
  const g = new Map<string, { t: string; cur: Cur; n: number; gross: number }>();
  for (const s of sales) if (s.type === '모델 판매') for (const x of s.rows) if (x.t && x.d.startsWith(ym)) { const k = s.cur + x.t, a = g.get(k) ?? { t: x.t, cur: s.cur, n: 0, gross: 0 }; a.n += sold(x); a.gross = r2(a.gross + x.g - (x.r ?? 0)); g.set(k, a); }
  return [...g.values()].sort((a, b) => b.gross - a.gross).slice(0, 5);
}
export interface Month { list: Sum[]; mat: number; won: number | null; need: Cur[]; noFee: number }
/** 그달 요약. 환율이 없는 돈이 섞이면 원화 합계를 내지 않는다(won = null) */
export function month(d: Data, ym: string): Month {
  const list = sums(d.sales, ym), rate = (c: Cur) => (c === '원' ? 1 : d.rates?.[c] ?? 0), need = [...new Set(list.map(x => x.cur))].filter(c => !rate(c)), mat = d.logs.filter(l => l.date.startsWith(ym)).reduce((s, l) => s + cost(d, l.mat, l.grams), 0);
  return { list, mat, need, noFee: list.reduce((s, x) => s + x.noFee, 0), won: need.length ? null : Math.round(list.reduce((s, x) => s + (x.gross - x.refund - x.fee) * rate(x.cur), 0) - mat) };
}
export const months = (d: Data) => [...new Set(d.sales.flatMap(s => s.rows.map(r => r.d.slice(0, 7))))].sort();
