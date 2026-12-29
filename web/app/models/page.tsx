'use client';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { ExampleNote, TabTop, Tile } from '@/components/ui';
import { rightsIssues } from '@/lib/rights';
import { find } from '@/lib/rules';
import { clearFilter, setFilter, useStore } from '@/lib/store';

export default function Models() {
  const { data: d, filter: f } = useStore(), cats = ['전체', ...new Set(d.models.map(m => m.cat))], on = f.status !== '전체' || f.ext !== '전체' || f.fav || f.sort !== '최근', list = find(d, f), open = d.models.filter(m => !m.example && m.rights.origin === '직접 제작' && rightsIssues(m).length).length;
  return (
    <>
      <TabTop title="모델"><Link className="btn p s" href="/models/new"><Icon n="plus" />모델 추가</Link></TabTop>
      <div className="find"><Icon n="find" /><input value={f.q} onChange={e => setFilter({ q: e.target.value })} placeholder="모델을 찾아보세요" aria-label="모델 찾기" /><Link className="ic" href="/models/filter" aria-label="필터" style={on ? { background: 'var(--pri)', color: '#fff' } : undefined}><Icon n="fil" /></Link></div>
      {d.models.length > 0 && <div className="pills">{cats.map(c => <button key={c} className={f.cat === c ? 'on' : ''} aria-pressed={f.cat === c} onClick={() => setFilter({ cat: c })}>{c} {c === '전체' ? d.models.length : d.models.filter(m => m.cat === c).length}</button>)}</div>}
      {open > 1 && <Link className="li slim" href="/models/rights"><div><b>이용 조건을 정하지 않은 모델 {open}개</b><small>한꺼번에 정할 수 있어요</small></div><Icon n="next" /></Link>}
      {on && <div className="hd"><span className="m">{[f.status !== '전체' && f.status, f.ext !== '전체' && f.ext, f.fav && '관심', f.sort === '이름' && '이름순'].filter(Boolean).join(' · ')} · {list.length}개</span><button onClick={clearFilter}>필터 지우기</button></div>}
      {list.length ? <div className="grid">{list.map(m => <Tile key={m.id} m={m} />)}</div> : <p className="empty">{d.models.length ? '조건에 맞는 모델이 없어요' : '첫 모델을 등록해 보세요'}</p>}
      <ExampleNote />
    </>
  );
}
