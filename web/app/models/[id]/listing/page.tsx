'use client';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Icon } from '@/components/icons';
import { Left } from '@/components/rights';
import { Pick, Seg, SubTop } from '@/components/ui';
import { CURS, LICENSES, OTHER, SITES, cleanUrl, listingIssues, rightsIssues, sameSet } from '@/lib/rights';
import { cur, today } from '@/lib/rules';
import { pass, removeListing, saveListing, toast, useStore } from '@/lib/store';
import type { Listing, Model } from '@/lib/types';

export default function Page() { return <Suspense><Find /></Suspense>; }
function Find() {
  const { id } = useParams<{ id: string }>(), site = useSearchParams().get('site'), { data } = useStore(), m = data.models.find(x => x.id === id), old = m?.listings.find(l => l.site === site);
  if (!m) return <><SubTop title="게시 기록" back="/models" /><p className="empty">지워졌거나 없는 모델이에요.</p></>;
  const left = rightsIssues(m);
  if (!old && (left.length || m.hold !== undefined)) return <><SubTop title="게시 기록" back={`/models/${m.id}`} /><div className="nar stack">{left.length ? <Left list={left} /> : <p className="tip"><b>공개를 보류한 모델이에요.</b> 보류를 풀면 기록할 수 있어요.</p>}<Link className="btn p" href={`/models/${m.id}${left.length ? '/rights' : ''}`}>{left.length ? '권리 정하기' : '모델로 가기'}</Link></div></>;
  return <Form key={old?.site ?? 'new'} m={m} old={old} />;
}
function Form({ m, old }: { m: Model; old?: Listing }) {
  const router = useRouter(), free = SITES.filter(s => s === old?.site || !m.listings.some(l => l.site === s)), etc = '직접 입력', back = `/models/${m.id}`;
  const [site, setSite] = useState(old ? (SITES.includes(old.site) ? old.site : etc) : free[0] ?? etc), [name, setName] = useState(old && !SITES.includes(old.site) ? old.site : ''), [url, setUrl] = useState(old?.url ?? ''), [date, setDate] = useState(old?.date ?? today()), [paid, setPaid] = useState<'무료' | '유료'>(old?.price ? '유료' : '무료'), [price, setPrice] = useState(old?.price ? String(old.price) : ''), [money, setMoney] = useState<NonNullable<Listing['cur']>>(old?.cur ?? '$');
  const [lic, setLic] = useState(old ? old.lic ?? OTHER : Object.keys(LICENSES).find(k => sameSet(LICENSES[k].perms, m.rights.perms)) ?? OTHER), [same, setSame] = useState(old?.same ?? false), [v, setV] = useState(old?.v ?? cur(m).v), [terms, setTerms] = useState(old?.terms ?? ''), [down, setDown] = useState(old?.down ?? false), [sure, setSure] = useState(false), [err, setErr] = useState<{ at: string; t: string } | null>(null);
  const known = lic !== OTHER, l: Listing = { site: site === etc ? name.trim() : site, same: known || same, url: undefined, date: date || today(), price: paid === '유료' ? Math.max(0, +price || 0) : undefined, cur: paid === '유료' ? money : undefined, lic: known ? lic : undefined, v, terms: terms || undefined, down: down || undefined }, bad = known || paid === '유료' ? listingIssues(m, { ...l, same: true }) : [];
  function save() {
    const u = cleanUrl(url), e = !l.site ? { at: 'nm', t: '사이트 이름을 적어 주세요' } : m.listings.some(x => x.site === l.site && x.site !== old?.site) ? { at: 'nm', t: '이미 기록한 사이트예요' } : u === null ? { at: 'url', t: '주소를 다시 확인해 주세요. 예: https://www.printables.com/model/123' } : paid === '유료' && !l.price ? { at: 'pr', t: '가격을 적어 주세요' } : null;
    if (e) { setErr(e); document.getElementById(e.at)?.focus(); return; }
    saveListing(m.id, { ...l, url: u || undefined }, old?.site); toast(old ? '게시 기록을 고쳤어요' : '게시 기록을 남겼어요'); pass.tab = '권리'; router.replace(back);
  }
  const E = ({ at }: { at: string }) => (err?.at === at ? <p className="err-t" role="alert">{err.t}</p> : null);
  return (
    <>
      <SubTop title={old ? '게시 기록 고치기' : '게시 기록'} back={back} />
      <form className="nar" noValidate onSubmit={e => { e.preventDefault(); save(); }}>
        <p><b>{m.name}</b></p>
        <Pick name="site" legend="올린 곳" items={[...free, etc]} value={site} onPick={x => { setSite(x); setErr(null); }} />
        {site === etc && <div><label className="f" htmlFor="nm">사이트 이름</label><input className="in" id="nm" maxLength={40} value={name} onChange={e => { setName(e.target.value); setErr(null); }} /><E at="nm" /></div>}
        <div><label className="f" htmlFor="url">글 주소 <span>선택</span></label><input className="in" id="url" inputMode="url" maxLength={300} value={url} onChange={e => { setUrl(e.target.value); setErr(null); }} placeholder="https://" /><E at="url" />{old?.url && url === old.url && /^https?:\/\//.test(old.url) && <p style={{ marginTop: 6 }}><a className="a" href={old.url} target="_blank" rel="noopener noreferrer">올린 글 열기</a></p>}</div>
        <fieldset><legend>가격</legend><Seg label="가격" items={[['무료', '무료'], ['유료', '유료']] as const} value={paid} onPick={x => { setPaid(x); setErr(null); }} />{paid === '유료' && <div className="row" style={{ marginTop: 10 }}><input className="in" id="pr" type="number" inputMode="decimal" min={0} step="any" value={price} onChange={e => { setPrice(e.target.value); setErr(null); }} aria-label="가격" style={{ flex: 1 }} /><select className="in" style={{ width: 96, flex: 'none' }} aria-label="돈 단위" value={money} onChange={e => setMoney(e.target.value as typeof money)}>{Object.keys(CURS).map(c => <option key={c}>{c}</option>)}</select></div>}<E at="pr" /></fieldset>
        <div><label className="f" htmlFor="lc">사이트에서 고른 라이선스</label><select className="in" id="lc" value={lic} onChange={e => setLic(e.target.value)}>{[...Object.keys(LICENSES), OTHER].map(x => <option key={x}>{x}</option>)}</select>{known ? <p className="m" style={{ marginTop: 6 }}>{LICENSES[lic].note}</p> : <label className="tick"><input type="checkbox" checked={same} onChange={e => setSame(e.target.checked)} /><span className="g">내가 정한 조건과 같은 것을 확인했어요</span></label>}</div>
        {bad.length > 0 && <div className="tip"><b>내 조건과 달라요</b><ul className="todo">{bad.map(t => <li key={t}>{t}</li>)}</ul></div>}
        <div className="halves"><div><label className="f" htmlFor="vr">올린 버전</label><select className="in" id="vr" value={v} onChange={e => setV(e.target.value)}>{[...m.versions].reverse().map(x => <option key={x.v}>{x.v}</option>)}</select></div><div><label className="f" htmlFor="dt">올린 날</label><input className="in" id="dt" type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} /></div></div>
        <div><label className="f" htmlFor="tm">약관을 확인한 날 <span>선택</span></label><input className="in" id="tm" type="date" max={today()} value={terms} onChange={e => setTerms(e.target.value)} /></div>
        {old && <label className="tick"><input type="checkbox" checked={down} onChange={e => setDown(e.target.checked)} /><span className="g">지금은 글을 내렸어요</span></label>}
        <button className="btn p">저장</button>
        {old && <button type="button" className="btn danger" onClick={() => { if (!sure) { setSure(true); return; } removeListing(m.id, old.site); toast('게시 기록을 지웠어요'); pass.tab = '권리'; router.replace(back); }}><Icon n="bin" />{sure ? '한 번 더 누르기' : '기록 지우기'}</button>}
      </form>
    </>
  );
}
