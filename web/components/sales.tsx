'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addMonth } from '@/lib/drops';
import { CURS } from '@/lib/rights';
import { today } from '@/lib/rules';
import { month, months, tops } from '@/lib/sales';
import { removeSales, setRates, toast, useStore } from '@/lib/store';
import type { Sales } from '@/lib/types';
import { Icon } from './icons';
import { Sheet } from './ui';

const won = (n: number) => `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString()}원`;
export function SalesTab() {
  const { data: d } = useStore(), all = months(d), [ym, setYm] = useState(all.at(-1) ?? today().slice(0, 7)), [rate, setRate] = useState(false), [del, setDel] = useState<Sales | null>(null), m = month(d, ym), top = tops(d.sales, ym), foreign = d.sales.some(s => s.cur !== '원');
  if (!d.sales.length) return <><section className="ban nar">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/img/gift.webp" alt="" /><h2>판매 CSV를 넣으면 달마다 모아 보여 드려요</h2></section><div className="nar stack" style={{ marginTop: 14 }}><Link className="btn p" href="/membership/sales"><Icon n="up" />판매 CSV 넣기</Link><Link className="btn" href="/membership/sales?hand=1">직접 적기</Link><p className="m">판매 사이트에서 내려받은 CSV를 넣어 주세요. 칸 이름이 달라도 골라서 맞출 수 있고, 같은 파일을 다시 넣어도 두 번 더해지지 않아요.</p></div></>;
  return (
    <div className="two">
      <div className="stack">
        <section className="card" style={{ paddingBlock: 8 }}><div className="mnav"><button className="ic" onClick={() => setYm(addMonth(ym, -1))} aria-label="이전 달"><Icon n="back" /></button><b>{ym.slice(0, 4)}년 {+ym.slice(5)}월</b><button className="ic" onClick={() => setYm(addMonth(ym, 1))} aria-label="다음 달"><Icon n="next" /></button></div></section>
        {!m.list.length ? <p className="empty card">이달에는 판매 기록이 없어요</p> : <>
          <section className="sum"><small>추정 기여이익</small>{m.won === null ? <><b>환율을 넣어 주세요</b><p>{m.need.join(', ')}를 원으로 바꿔야 합칠 수 있어요.</p></> : <><b>약 {won(m.won)}</b><p>판매 − 환불 − 수수료 − 시험 출력 재료비{m.noFee > 0 && <><br />수수료를 모르는 {m.noFee}건은 빼지 못했어요</>}</p></>}</section>
          <section className="card"><h2 style={{ marginBottom: 6 }}>판매한 곳</h2>{m.list.map(x => <div className="ln" key={x.site + x.type + x.cur}><span className="g"><b>{x.site}</b><br /><small>{x.type} {x.n.toLocaleString()}{x.type === '멤버십' ? '명' : '건'} · 수수료 {x.noFee ? (x.fee ? `${CURS[x.cur](x.fee)}, ${x.noFee}건 미입력` : '미입력') : CURS[x.cur](x.fee)}{x.refund > 0 && ` · 환불 ${CURS[x.cur](x.refund)}`}</small></span><b>{CURS[x.cur](x.gross)}</b></div>)}<div className="ln"><span className="g"><b>시험 출력 재료비</b><br /><small>이달 출력 기록으로 계산</small></span><b>-{won(m.mat)}</b></div></section></>}
        <p className="m">장비비, 전기료, 세금, 내 시간은 들어 있지 않아 순이익이 아니에요.</p>
      </div>
      <div className="stack">
        {top.length > 0 && <section className="card"><h2 style={{ marginBottom: 6 }}>많이 팔린 모델</h2>{top.map(x => <div className="ln" key={x.cur + x.t}><b className="g">{x.t}</b><small>{x.n.toLocaleString()}건</small><b>{CURS[x.cur](x.gross)}</b></div>)}</section>}
        {foreign && <section className="card"><div className="hd"><h2>환율</h2><button onClick={() => setRate(true)}>{d.rates ? '고치기' : '넣기'}</button></div><dl className="kv">{(['$', '€'] as const).filter(c => d.sales.some(s => s.cur === c)).map(c => <div key={c} style={{ display: 'contents' }}><dt>1{c === '$' ? '달러' : '유로'}</dt><dd>{d.rates?.[c] ? `${d.rates[c].toLocaleString()}원` : '미입력'}</dd></div>)}{d.rates && <><dt>기준일</dt><dd>{d.rates.date}</dd></>}</dl></section>}
        <Link className="btn" href="/membership/sales?hand=1"><Icon n="plus" />직접 적기</Link>
        <section className="card"><h2 style={{ marginBottom: 6 }}>넣은 자료</h2>{[...d.sales].reverse().map(s => <button className="ln" key={s.id} onClick={() => setDel(s)}><span className="g"><b>{s.name}</b><br /><small>{s.site} · {s.type} · {s.rows.length.toLocaleString()}줄 · {s.at.slice(5).replace('-', '/')} 넣음</small></span><Icon n="bin" /></button>)}</section>
      </div>
      {rate && <RateSheet onClose={() => setRate(false)} />}
      {del && <Sheet title="넣은 자료를 지울까요?" onClose={() => setDel(null)}><div className="stack"><p>‘{del.name}’의 {del.rows.length.toLocaleString()}줄이 집계에서 빠져요. 파일이 있으면 다시 넣을 수 있어요.</p><div className="row"><button className="btn full" onClick={() => setDel(null)}>그대로 두기</button><button className="btn k full" onClick={() => { removeSales(del.id); setDel(null); toast('지웠어요'); }}>지우기</button></div></div></Sheet>}
    </div>
  );
}
function RateSheet({ onClose }: { onClose: () => void }) {
  const { data: d } = useStore(), [a, setA] = useState(String(d.rates?.$ ?? '')), [b, setB] = useState(String(d.rates?.['€'] ?? '')), [date, setDate] = useState(d.rates?.date ?? today());
  return <Sheet title="환율" onClose={onClose}><form onSubmit={e => { e.preventDefault(); setRates({ $: +a || undefined, '€': +b || undefined, date: date || today() }); toast('환율을 저장했어요'); onClose(); }}>{([['1달러', a, setA, 'ra'], ['1유로', b, setB, 'rb']] as const).map(([n, v, f, id]) => <div key={id}><label className="f" htmlFor={id}>{n} <span>몇 원</span></label><input className="in" id={id} type="number" inputMode="decimal" min={0} step="any" value={v} onChange={e => f(e.target.value)} /></div>)}<div><label className="f" htmlFor="rd">기준일</label><input className="in" id="rd" type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} /></div><p className="m">모든 달에 같은 환율을 써요.</p><button className="btn p">저장</button></form></Sheet>;
}
