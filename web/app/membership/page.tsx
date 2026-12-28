'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { SalesTab } from '@/components/sales';
import { Badge, ExampleNote, Seg, Sheet, TabTop, Thumb } from '@/components/ui';
import { DROP_TONE, READY_BY, addMonth, calendar, daysTo, dday, dropModels, dropState, listingWarn, notReady, sortDrops } from '@/lib/drops';
import { cur, today } from '@/lib/rules';
import { pass, pushBack, saveDrop, toast, useStore } from '@/lib/store';
import type { Drop } from '@/lib/types';

export default function Membership() {
  const [tab, setTab] = useState<'일정' | '판매'>(pass.member ?? '일정'); useEffect(() => { delete pass.member; }, []);
  return <><TabTop title="멤버십">{tab === '일정' ? <Link className="btn p s" href="/membership/plan"><Icon n="plus" />공개일</Link> : <Link className="btn p s" href="/membership/sales"><Icon n="up" />CSV 넣기</Link>}</TabTop><div className="nar" style={{ marginBottom: 14 }}><Seg label="멤버십 내용" items={[['일정', '공개 일정'], ['판매', '판매 집계']] as const} value={tab} onPick={setTab} /></div>{tab === '일정' ? <Plan /> : <SalesTab />}<ExampleNote /></>;
}
function Plan() {
  const { data: d } = useStore(), now = today(), all = sortDrops(d.drops), [ym, setYm] = useState(() => (all.some(x => x.date.startsWith(now.slice(0, 7))) ? now : all.find(x => !x.done && x.date > now)?.date ?? now).slice(0, 7)), here = all.filter(x => x.date.startsWith(ym)), late = all.filter(x => !x.done && !x.date.startsWith(ym) && daysTo(x.date) < 0), later = all.filter(x => !x.done && !here.includes(x) && !late.includes(x));
  return (
    <div className="two">
      <section className="card">
        <div className="mnav"><button className="ic" onClick={() => setYm(addMonth(ym, -1))} aria-label="이전 달"><Icon n="back" /></button><b>{ym.slice(0, 4)}년 {+ym.slice(5)}월</b><button className="ic" onClick={() => setYm(addMonth(ym, 1))} aria-label="다음 달"><Icon n="next" /></button></div>
        <div className="cal">{[...'일월화수목금토'].map(x => <small key={x}>{x}</small>)}{calendar(ym).map((n, i) => { const date = `${ym}-${String(n).padStart(2, '0')}`, x = here.find(y => y.date === date), st = x && dropState(d, x); return !n ? <span key={i} /> : x ? <a key={i} className={`has ${st === '게시 완료' ? 'done' : st === '확인 필요' ? 'bad' : ''}`} href={`#d-${x.id}`} aria-label={`${+ym.slice(5)}월 ${n}일 ${x.title || '월 공개'} ${st}`}>{n}</a> : <span key={i} className={date === now ? 'now' : ''}>{n}</span>; })}</div>
      </section>
      <div className="stack">
        {late.map(x => <Card key={x.id} x={x} />)}{here.map(x => <Card key={x.id} x={x} />)}
        {!here.length && <p className="empty card">{+ym.slice(5)}월에는 공개일이 없어요</p>}
        {later.length > 0 && <><h2>다른 달</h2>{later.map(x => <Card key={x.id} x={x} />)}</>}
        <p className="m">결제와 구독, 파일 전달은 판매 사이트에서 이뤄져요. 여기서는 약속한 날까지 준비됐는지 챙겨요.</p>
      </div>
    </div>
  );
}
function Card({ x }: { x: Drop }) {
  const { data: d } = useStore(), [ask, setAsk] = useState(false), st = dropState(d, x), ms = dropModels(d, x), left = ms.filter(m => notReady(d, m)), n = daysTo(x.date), soon = !x.done && left.length > 0 && n <= READY_BY;
  return (
    <section className="card" id={`d-${x.id}`} style={{ scrollMarginTop: 12 }}>
      <div className="hd"><div><h2>{x.title || '월 공개'}</h2><small>{x.date.slice(5).replace('-', '/')} · {x.done ? `${x.done.slice(5).replace('-', '/')}에 게시` : dday(n)}</small></div><Badge t={st} tone={DROP_TONE[st]} /></div>
      {ms.map(m => { const why = x.done ? listingWarn(m) : notReady(d, m); return <Link className="ln" key={m.id} href={`/models/${m.id}`}><Thumb v={cur(m)} className="pic s44" /><span className="g"><b>{m.name}</b>{why && <><br /><small style={{ color: 'var(--warn)' }}>{why}</small></>}</span>{!x.done && <Badge t={why ? '확인' : '준비됨'} tone={why ? 'warn' : 'ok'} />}<Icon n="next" /></Link>; })}
      {!ms.length && <p className="m">공개할 모델을 골라 주세요</p>}
      {soon && <p className="tip" style={{ margin: '10px 0' }}><b>공개 {READY_BY}일 전까지 준비되지 않은 모델이 있어요.</b> 다음 달로 넘기거나 날짜를 바꿔 주세요.</p>}
      {x.log?.map(t => <p className="m" key={t}>{t.slice(5).replace('-', '/')}</p>)}
      <div className="wrap" style={{ marginTop: 12 }}>
        {soon && <button className="btn s p" onClick={() => { pushBack(x.id, left.map(m => m.id)); toast(`모델 ${left.length}개를 다음 달로 넘겼어요`); }}>{left.length}개 다음 달로 넘기기</button>}
        {st === '공개 준비' && <button className="btn s p" onClick={() => setAsk(true)}>게시했어요</button>}
        {x.done ? <button className="btn s" onClick={() => { saveDrop({ ...x, done: undefined }); toast('게시 완료를 취소했어요'); }}>게시 완료 취소</button> : <Link className="btn s" href={`/membership/plan?d=${x.id}`}>고치기</Link>}
      </div>
      {ask && <Sheet title="게시했나요?" onClose={() => setAsk(false)}><div className="stack"><p>판매 사이트에 모델 {ms.length}개를 올린 뒤에 눌러 주세요. 앱이 대신 올리지는 않아요.</p><div className="row"><button className="btn full" onClick={() => setAsk(false)}>아직이요</button><button className="btn p full" onClick={() => { saveDrop({ ...x, done: today() }); toast('게시 완료로 표시했어요'); setAsk(false); }}>올렸어요</button></div></div></Sheet>}
    </section>
  );
}
