'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PRESETS, listingIssues, priceText, rightsIssues, sameSet, sellText } from '@/lib/rights';
import { cur, md, passed } from '@/lib/rules';
import { setHold, toast, useStore } from '@/lib/store';
import { PERMS, type Model, type Perm } from '@/lib/types';
import { Icon } from './icons';
import { Badge, Seg, Sheet } from './ui';

/** 허용 범위 고르기: 자주 쓰는 묶음을 누르거나 하나씩 정한다 */
export function PermPick({ value, onPick }: { value: Perm[]; onPick: (p: Perm[]) => void }) {
  return <fieldset><legend>허용 범위</legend><div className="pick" style={{ marginBottom: 12 }}>{PRESETS.map(([n, p]) => <label key={n}><input type="radio" name="preset" checked={sameSet(value, p)} onChange={() => onPick([...p])} /><span>{n}</span></label>)}</div><div className="card" style={{ paddingBlock: 6 }}>{PERMS.map((n, i) => <div className="perm" key={n}><b>{n}</b><Seg<Perm> label={n} items={[['허용', '허용'], ['금지', '금지']]} value={value[i]} onPick={p => onPick(value.map((q, k) => (k === i ? p : q)))} /></div>)}</div></fieldset>;
}
export const Left = ({ list }: { list: string[] }) => <div className="tip"><b>공개하기 전에 정할 것</b><ul className="todo">{list.map(t => <li key={t}>{t}</li>)}</ul></div>;

/** 모델 화면의 권리·게시 칸 */
export function RightsTab({ m }: { m: Model }) {
  const { data: d } = useStore(), r = m.rights, left = rightsIssues(m), [text, setText] = useState(''), [hold, setH] = useState(false), src = r.source.trim(), link = /^https?:\/\//.test(src);
  async function copy() { const t = sellText(d, m); try { await navigator.clipboard.writeText(t); toast('판매 사이트에 붙여 넣을 글을 복사했어요'); } catch { setText(t); } }
  return (
    <>
      {m.hold !== undefined && <div className="tip"><b>공개를 보류한 모델이에요.</b> {m.hold}<br /><button className="btn s" style={{ marginTop: 10 }} onClick={() => { setHold(m.id); toast('보류를 풀었어요'); }}>보류 풀기</button></div>}
      <section className="card">
        <div className="hd"><h2>권리</h2><Link href={`/models/${m.id}/rights`}>{left.length ? '정하기' : '고치기'} <Icon n="next" /></Link></div>
        <dl className="kv"><dt>만든 방법</dt><dd>{r.origin}</dd>
          {r.origin !== '직접 제작' && <><dt>{r.origin === '리믹스' ? '원본' : '만든 사람'}</dt><dd>{!src ? <Badge t="미확인" tone="warn" /> : link ? <a className="a" href={src} target="_blank" rel="noopener noreferrer">{src.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)}</a> : src}</dd></>}
          {r.origin === '리믹스' && <><dt>원본 라이선스</dt><dd>{r.lic || <Badge t="미확인" tone="warn" />}</dd></>}{r.proof && r.origin !== '직접 제작' && <><dt>허락</dt><dd>{r.proof}</dd></>}
          {PERMS.map((n, i) => <div key={n} style={{ display: 'contents' }}><dt>{n}</dt><dd>{r.perms[i] === '미확인' ? <Badge t="미확인" tone="warn" /> : r.perms[i]}</dd></div>)}</dl>
      </section>
      {left.length > 0 && <Left list={left} />}
      <section className="card">
        <div className="hd"><h2>게시한 곳</h2>{!left.length && m.hold === undefined && <Link href={`/models/${m.id}/listing`}><Icon n="plus" />추가</Link>}</div>
        {m.listings.map(l => { const bad = listingIssues(m, l), old = !l.down && l.v && l.v !== cur(m).v; return <Link className="ln" key={l.site} href={`/models/${m.id}/listing?site=${encodeURIComponent(l.site)}`}><span className="g"><b>{l.site}</b><br /><small>{[l.date && md(l.date), l.v, l.lic || l.price ? priceText(l) : null].filter(Boolean).join(' · ')}{bad.map(t => <span key={t} style={{ display: 'block', color: 'var(--warn)' }}>{t}</span>)}{old && <span style={{ display: 'block', color: 'var(--warn)' }}>새 버전 {cur(m).v}으로 바꿔 올려 주세요</span>}</small></span>{l.down ? <Badge t="내림" /> : bad.length ? <Badge t="조건 다름" tone="warn" /> : <Badge t="게시됨" tone="pri" />}<Icon n="next" /></Link>; })}
        {!m.listings.length && <p className="m">{left.length ? '권리를 먼저 정하면 게시 기록을 남길 수 있어요.' : '판매 사이트에 올린 뒤 주소와 가격을 적어 두세요.'}</p>}
      </section>
      {!left.length && !passed(d, m) && <p className="m">{cur(m).v}은 아직 시험 출력에 성공하지 않아서 글에 출력 설정이 빠져요.</p>}
      {!left.length && <button className="btn p" onClick={() => void copy()}><Icon n="copy" />게시할 글 복사</button>}
      {m.hold === undefined && <button className="btn" onClick={() => setH(true)}>공개 보류하기</button>}
      <p className="m">직접 적은 내용을 정리해 주는 기능이고, 법률 판단을 대신하지 않아요. 올리기 전에 각 사이트의 약관을 확인해 주세요.</p>
      {text && <Sheet title="게시할 글" onClose={() => setText('')}><textarea className="in" readOnly rows={12} value={text} onFocus={e => e.target.select()} /></Sheet>}
      {hold && <HoldSheet m={m} onClose={() => setH(false)} />}
    </>
  );
}
function HoldSheet({ m, onClose }: { m: Model; onClose: () => void }) {
  const [why, setWhy] = useState('');
  return <Sheet title="공개를 보류할까요?" onClose={onClose}><form onSubmit={e => { e.preventDefault(); setHold(m.id, why.trim()); toast('공개를 보류했어요'); onClose(); }}><p className="m">보류한 모델은 할 일과 공개 가능 목록에서 빠져요. 이미 올린 글은 각 사이트에서 직접 내려야 해요.</p><div><label className="f" htmlFor="hw">이유 <span>선택</span></label><textarea className="in" id="hw" maxLength={200} value={why} onChange={e => setWhy(e.target.value)} placeholder="예: 원작자에게 확인 중" /></div><button className="btn p">보류하기</button></form></Sheet>;
}
