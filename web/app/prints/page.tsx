'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { LogList, PassCard } from '@/components/logs';
import { ExampleNote, TabTop } from '@/components/ui';
import { WHY, cost, failReasons, passes } from '@/lib/rules';
import { pass, useStore } from '@/lib/store';

const TABS = ['전체', '성공', '실패', '통과 설정'];
export default function Prints() {
  const { data: d } = useStore(), [t, setT] = useState(pass.prints ?? '전체'), why = failReasons(d.logs), ok = passes(d.logs), g = d.logs.reduce((s, l) => s + l.grams, 0), won = d.logs.reduce((s, l) => s + cost(d, l.mat, l.grams), 0);
  useEffect(() => { delete pass.prints; }, []);
  return (
    <>
      <TabTop title="출력 기록"><Link className="btn p s" href="/prints/log"><Icon n="plus" />결과 기록</Link></TabTop>
      <div className="pills" role="group" aria-label="기록 종류">{TABS.map(x => <button key={x} className={t === x ? 'on' : ''} aria-pressed={t === x} onClick={() => setT(x)}>{x}</button>)}</div>
      {t === '통과 설정' ? <>
        <p className="m" style={{ marginBottom: 12 }}>성공한 프린터·재료·설정 조합이에요. 다른 조합까지 보장하지는 않아요.</p>
        {ok.length ? <div className="cards">{ok.map(x => <PassCard key={x.l.id} {...x} />)}</div> : <p className="empty card">성공한 기록이 생기면 설정이 여기에 모여요</p>}
      </> : (
        <div className="two">
          <LogList logs={d.logs.filter(l => t === '전체' || l.ok === (t === '성공'))} empty={t === '전체' ? undefined : `${t}한 기록이 없어요`} />
          {d.logs.length > 0 && <div className="stack">
            <section className="card"><h2 style={{ marginBottom: 12 }}>자주 실패한 이유</h2>{why.length ? <><ul className="bars">{why.map(([k, n]) => <li key={k}><span>{k}</span><i style={{ width: `${(n / why[0][1]) * 100}%` }} /><b>{n}번</b></li>)}</ul><p className="tip" style={{ marginTop: 14 }}><b>{why[0][0]}</b> {WHY[why[0][0]]}</p></> : <p className="m">실패한 기록이 없어요</p>}</section>
            <section className="card"><h2 style={{ marginBottom: 10 }}>시험 출력에 쓴 재료</h2><dl className="kv"><dt>무게</dt><dd>{g.toLocaleString()} g</dd><dt>재료비</dt><dd>약 {(Math.round(won / 10) * 10).toLocaleString()}원</dd></dl></section>
          </div>}
        </div>
      )}
      <ExampleNote />
    </>
  );
}
