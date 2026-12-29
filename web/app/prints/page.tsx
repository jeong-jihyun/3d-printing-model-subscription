'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { LogList, PassCard } from '@/components/logs';
import { ExampleNote, Seg, Status, TabTop, Thumb } from '@/components/ui';
import { WHY, cost, cur, failReasons, find, logsOf, needPrint, NO_FILTER, passes, sizeText, statusOf } from '@/lib/rules';
import { pass, useStore } from '@/lib/store';

type Tab = '할 것' | '기록' | '통과';
const PAGE = 20;
export default function Prints() {
  const { data: d } = useStore(), [t, setT] = useState<Tab>(() => pass.prints ?? (d.models.some(m => needPrint(d, m)) ? '할 것' : '기록')), ok = passes(d.logs);
  useEffect(() => { delete pass.prints; }, []);
  return (
    <>
      <TabTop title="출력"><Link className="btn p s" href="/prints/log"><Icon n="plus" />결과 기록</Link></TabTop>
      <div className="nar" style={{ marginBottom: 14 }}><Seg label="출력 내용" items={[['할 것', '출력할 모델'], ['기록', '출력 기록'], ['통과', '통과 설정']] as const} value={t} onPick={setT} /></div>
      {t === '할 것' ? <Todo /> : t === '기록' ? <Logs /> : <>
        <p className="m" style={{ marginBottom: 12 }}>성공한 프린터·재료·설정 조합이에요. 다른 조합까지 보장하지는 않아요.</p>
        {ok.length ? <div className="cards">{ok.map(x => <PassCard key={x.l.id} {...x} />)}</div> : <p className="empty card">성공한 기록이 생기면 설정이 여기에 모여요</p>}
      </>}
      <ExampleNote />
    </>
  );
}
/** 지금 버전으로 아직 성공하지 못한 모델. 다시 뽑을 것이 먼저 온다 */
function Todo() {
  const { data: d } = useStore(), [cat, setCat] = useState('전체'), [n, setN] = useState(PAGE), all = find(d, { ...NO_FILTER, status: '출력 필요' }).sort((a, b) => +(statusOf(d, b) === '다시 출력') - +(statusOf(d, a) === '다시 출력'));
  const cats = ['전체', ...new Set(d.models.filter(m => all.includes(m)).map(m => m.cat))], list = all.filter(m => cat === '전체' || m.cat === cat);
  if (!all.length) return <p className="empty card">{d.models.length ? '밀린 시험 출력이 없어요' : '첫 모델을 등록해 보세요'}</p>;
  return (
    <>
      <div className="pills" role="group" aria-label="분류">{cats.map(c => <button key={c} className={cat === c ? 'on' : ''} aria-pressed={cat === c} onClick={() => { setCat(c); setN(PAGE); }}>{c} {c === '전체' ? all.length : all.filter(m => m.cat === c).length}</button>)}</div>
      <div className="list wide">{list.slice(0, n).map(m => { const v = cur(m), last = logsOf(d, m)[0]; return <Link className="li" key={m.id} href={`/prints/setup?m=${m.id}&from=prints`}><Thumb v={v} /><div><b>{m.name} {v.v}</b><small>{last && !last.ok ? `${last.v} 실패 · ${last.why ?? '기타'}` : v.stat ? sizeText(v.stat.size) : '크기를 아직 몰라요'}</small></div><Status s={statusOf(d, m)} /></Link>; })}</div>
      {list.length > n && <button className="btn full" style={{ marginTop: 14 }} onClick={() => setN(n + PAGE)}>더 보기 ({list.length - n}개 남음)</button>}
    </>
  );
}
function Logs() {
  const { data: d } = useStore(), [t, setT] = useState('전체'), why = failReasons(d.logs), g = d.logs.reduce((s, l) => s + l.grams, 0), won = d.logs.reduce((s, l) => s + cost(d, l.mat, l.grams), 0);
  return (
    <>
      <div className="pills" role="group" aria-label="기록 종류">{['전체', '성공', '실패'].map(x => <button key={x} className={t === x ? 'on' : ''} aria-pressed={t === x} onClick={() => setT(x)}>{x}</button>)}</div>
      <div className="two">
        <LogList logs={d.logs.filter(l => t === '전체' || l.ok === (t === '성공'))} empty={t === '전체' ? undefined : `${t}한 기록이 없어요`} />
        {d.logs.length > 0 && <div className="stack">
          <section className="card"><h2 style={{ marginBottom: 12 }}>자주 실패한 이유</h2>{why.length ? <><ul className="bars">{why.map(([k, n]) => <li key={k}><span>{k}</span><i style={{ width: `${(n / why[0][1]) * 100}%` }} /><b>{n}번</b></li>)}</ul><p className="tip" style={{ marginTop: 14 }}><b>{why[0][0]}</b> {WHY[why[0][0]]}</p></> : <p className="m">실패한 기록이 없어요</p>}</section>
          <section className="card"><h2 style={{ marginBottom: 10 }}>시험 출력에 쓴 재료</h2><dl className="kv"><dt>무게</dt><dd>{g.toLocaleString()} g</dd><dt>재료비</dt><dd>약 {(Math.round(won / 10) * 10).toLocaleString()}원</dd></dl></section>
        </div>}
      </div>
    </>
  );
}
