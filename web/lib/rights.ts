import { cur, logsOf, shareText } from './rules';
import { PERMS, type Data, type Listing, type Model, type Perm } from './types';

/** 허용 범위는 PERMS 순서(개인 출력, 출력물 판매, 파일 재배포, 수정·리믹스). CC 조건은 creativecommons.org 기준이고, 표준 라이선스는 개인 출력만 된다 */
const o: Perm = '허용', x: Perm = '금지';
export const LICENSES: Record<string, { perms: Perm[]; note: string }> = {
  '표준 라이선스 (개인용)': { perms: [o, x, x, x], note: 'Printables·MakerWorld의 Standard Digital File License, Cults3D의 개인 이용' },
  '출력물 판매 허용 라이선스': { perms: [o, o, x, x], note: '상업 이용(Commercial Use) 조건. 파일은 나눌 수 없음' },
  'CC BY': { perms: [o, o, o, o], note: '저작자 표시' }, 'CC BY-SA': { perms: [o, o, o, o], note: '저작자 표시, 같은 조건으로 공개' },
  'CC BY-NC': { perms: [o, x, o, o], note: '저작자 표시, 비영리' }, 'CC BY-NC-SA': { perms: [o, x, o, o], note: '저작자 표시, 비영리, 같은 조건으로 공개' },
  'CC BY-ND': { perms: [o, o, o, x], note: '저작자 표시, 변경 금지' }, 'CC BY-NC-ND': { perms: [o, x, o, x], note: '저작자 표시, 비영리, 변경 금지' }, 'CC0': { perms: [o, o, o, o], note: '조건 없음' },
};
export const OTHER = '그 밖의 라이선스', ALLOWED = '따로 허락받음';
export const SRC_LICENSES = [...Object.keys(LICENSES), ALLOWED];
export const PRESETS: [string, Perm[]][] = [['개인용만', [o, x, x, x]], ['출력물 판매까지', [o, o, x, x]], ['모두 허용', [o, o, o, o]]];
export const SITES = ['Printables', 'MakerWorld', 'Cults3D', 'MyMiniFactory', 'Thangs'];
export const sameSet = (a: Perm[], b: Perm[]) => a.every((p, i) => p === b[i]);

/** 공개하기 전에 채우거나 풀어야 할 것. 비어 있으면 권리 확인이 끝난 것이다(법률 판단은 아니다) */
export function rightsIssues(m: Pick<Model, 'rights'>): string[] {
  const r = m.rights, out: string[] = [], has = (s?: string) => !!s?.trim(), lic = r.lic ?? '';
  const left = PERMS.filter((_, i) => r.perms[i] === '미확인'); if (left.length) out.push(`허용할지 정해 주세요: ${left.join(', ')}`);
  if (r.origin === '리믹스') {
    if (!has(r.source)) out.push('원본 모델의 주소를 적어 주세요');
    if (!lic) out.push('원본의 라이선스를 골라 주세요');
    else if (lic === ALLOWED) { if (!has(r.proof)) out.push('언제, 누구에게, 어떤 허락을 받았는지 적어 주세요'); }
    else if (LICENSES[lic]?.perms[3] === x) out.push('원본이 수정·리믹스를 허용하지 않아 고친 모델을 공개할 수 없어요');
    else {
      if (LICENSES[lic]?.perms[1] === x && r.perms[1] === o) out.push('원본이 비영리 조건이라 출력물 판매를 허용할 수 없어요');
      if (lic.endsWith('-SA') && !left.length && !sameSet(r.perms, LICENSES[lic].perms)) out.push(`원본과 같은 조건(${lic})으로 공개해야 해요`);
    }
  }
  if (r.origin === '의뢰·구매') { if (!has(r.source)) out.push('누구에게 의뢰하거나 샀는지 적어 주세요'); if (!has(r.proof)) out.push('공개해도 된다는 허락을 언제, 어떻게 받았는지 적어 주세요'); }
  return out;
}
/** 게시한 곳의 조건이 내 조건과 다른 부분 */
export function listingIssues(m: Model, l: Listing): string[] {
  if (l.down) return [];
  const a = l.lic ? LICENSES[l.lic] : undefined, out = a ? PERMS.flatMap((n, i) => (m.rights.perms[i] !== '미확인' && m.rights.perms[i] !== a.perms[i] ? [`${n}: 내 조건은 ${m.rights.perms[i]}, 게시한 곳은 ${a.perms[i]}`] : [])) : l.same ? [] : ['게시한 곳의 라이선스가 내 조건과 달라요'];
  if (l.price && m.rights.origin === '리믹스' && /-NC/.test(m.rights.lic ?? '')) out.push('원본이 비영리 조건인데 유료로 올렸어요');
  return out;
}
export const live = (m: Model) => m.listings.filter(l => !l.down);
/** 게시한 뒤에 손볼 것 한 줄 */
export function listingNote(m: Model): string | null {
  const bad = live(m).find(l => listingIssues(m, l).length); if (bad) return `${bad.site}의 라이선스가 내 조건과 달라요`;
  const old = live(m).find(l => l.v && l.v !== cur(m).v); return old ? `${old.site}에는 아직 ${old.v}이 올라가 있어요` : null;
}
export const CURS = { 원: (n: number) => `${n.toLocaleString()}원`, $: (n: number) => `$${n}`, '€': (n: number) => `€${n}` } as const;
export const priceText = (l: Listing) => (l.price ? CURS[l.cur ?? '원'](l.price) : '무료');
/** 주소 앞을 채우고 확인한다. 잘못된 주소면 null, 비었으면 빈 글자 */
export function cleanUrl(s: string): string | null {
  const t = s.trim(); if (!t) return ''; try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : 'https://' + t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null; } catch { return null; }
}
export function licenseText(m: Model): string {
  const r = m.rights, can = PERMS.filter((_, i) => r.perms[i] === o), no = PERMS.filter((_, i) => r.perms[i] === x);
  return ['이용 조건', can.length && `할 수 있어요: ${can.join(', ')}`, no.length && `할 수 없어요: ${no.join(', ')}`, r.origin === '리믹스' && r.source && `원본: ${r.source}${r.lic ? ` (${r.lic})` : ''}`].filter(Boolean).join('\n');
}
/** 판매 사이트에 붙여 넣을 글: 크기, 시험 출력에 성공한 설정, 이용 조건 */
export function sellText(d: Data, m: Model): string {
  const v = cur(m), ok = logsOf(d, m, v.v).find(l => l.ok);
  return [m.name, m.use, v.stat && `크기 ${v.stat.size.map(n => +n.toFixed(1)).join(' × ')}mm`, ok && shareText(d, ok), m.care && `주의사항\n${m.care}`, licenseText(m), m.ai && 'AI 도구를 사용해 만든 모델입니다.'].filter(Boolean).join('\n\n');
}
