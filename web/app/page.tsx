'use client';
import Link from 'next/link';
import { HeroCard } from '@/components/hero';
import { Icon } from '@/components/icons';
import { Badge, ExampleNote, Status, Thumb, Tile } from '@/components/ui';
import { listingNote, rightsIssues } from '@/lib/rights';
import { DROP_TONE, daysTo, dday, dropModels, dropState, nextDrop } from '@/lib/drops';
import { cur, find, logsOf, needPrint, nextModel, NO_FILTER, statusOf } from '@/lib/rules';
import { restoreExamples, setFilter, useStore } from '@/lib/store';

export default function Home() {
  const { data: d } = useStore(), next = nextModel(d), drop = nextDrop(d), near = drop && daysTo(drop.date) <= 14 ? drop : undefined, todo = d.models.filter(m => m !== next && (statusOf(d, m) === '게시됨' ? !!listingNote(m) : !['공개 가능', '보류'].includes(statusOf(d, m)))), n = (f: (m: (typeof d.models)[0]) => boolean) => d.models.filter(f).length;
  const go = (status: string) => () => setFilter({ ...NO_FILTER, status });
  return (
    <>
      <header className="top"><span className="word">LAYER WORKS</span><Link className="ic" href="/models/new" aria-label="모델 추가"><Icon n="plus" /></Link></header>
      {next ? <HeroCard m={next} /> : (
        <section className="hero"><div className="shade" /><div className="tx0"><h1>{d.models.length ? '밀린 시험 출력이 없어요' : <>첫 모델을<br />넣어 보세요</>}</h1><p>{d.models.length ? '새 모델을 넣어 보세요.' : 'STL·3MF 파일을 넣으면 크기와 무게를 바로 알려 드려요.'}</p><div className="wrap"><Link className="btn r" href="/models/new">모델 추가 <Icon n="next" /></Link>{!d.models.length && <button className="btn r" onClick={restoreExamples}>예시로 둘러보기</button>}</div></div></section>
      )}
      <nav className="cnt" aria-label="모델 상태">
        <Link href="/models" onClick={go('출력 필요')}><svg viewBox="0 0 30 30"><path d="M4 5h22v15H4z" fill="#5E82E4" /><path d="M15 8v4M12 12h6l-3 4z" stroke="#fff" strokeWidth="2" fill="#fff" strokeLinejoin="round" /><path d="M9 26h12M15 20v6" stroke="#3157C8" strokeWidth="2.5" strokeLinecap="round" /></svg><b>{n(m => needPrint(d, m))}</b><small>출력 필요</small></Link>
        <Link href="/models" onClick={go('권리 확인')}><svg viewBox="0 0 30 30"><path d="M15 3l10 4v8c0 6-4 10-10 12C9 25 5 21 5 15V7z" fill="#F39C8D" /><path d="M15 9v7M15 20v.1" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" /></svg><b>{n(m => statusOf(d, m) === '권리 확인')}</b><small>권리 확인</small></Link>
        <Link href="/models" onClick={go('공개 가능')}><svg viewBox="0 0 30 30"><path d="M15 2.500 26 8.500 15 14.500 4 8.500z" fill="#9DB4F4" /><path d="M4 8.500l11 6v13l-11-6z" fill="#5E82E4" /><path d="M26 8.500l-11 6v13l11-6z" fill="#3157C8" /></svg><b>{n(m => statusOf(d, m) === '공개 가능')}</b><small>공개 가능</small></Link>
      </nav>
      {d.models.length > 0 && (
        <div className="home">
          <section><div className="hd"><h2>다음 할 일</h2></div><div className="list">
            {near && <Link className="li slim" style={{ margin: 0 }} href="/membership"><div><b>{near.title || '월 공개'} {dday(daysTo(near.date))}</b><small>{near.date.slice(5).replace('-', '/')} · 모델 {dropModels(d, near).length}개</small></div><Badge t={dropState(d, near)} tone={DROP_TONE[dropState(d, near)]} /></Link>}
            {todo.slice(0, 4).map(m => <Link key={m.id} className="li" href={`/models/${m.id}`}><Thumb v={cur(m)} /><div><b>{m.name}</b><small>{statusOf(d, m) === '권리 확인' ? rightsIssues(m)[0] : statusOf(d, m) === '게시됨' ? listingNote(m) : logsOf(d, m)[0]?.memo || '아직 시험 출력 전이에요'}</small></div><Status s={statusOf(d, m)} /></Link>)}
            {!todo.length && !near && <p className="empty card">남은 일이 없어요</p>}
          </div></section>
          <section><div className="hd"><h2>내 모델</h2><Link href="/models" onClick={go('전체')}>더보기 <Icon n="next" /></Link></div><div className="grid">{find(d, NO_FILTER).slice(0, 6).map(m => <Tile key={m.id} m={m} />)}</div></section>
        </div>
      )}
      <ExampleNote />
    </>
  );
}
