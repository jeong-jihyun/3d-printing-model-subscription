'use client';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { SubTop } from '@/components/ui';
import { NO_FILTER } from '@/lib/rules';
import { setFilter, useStore } from '@/lib/store';

export default function FilterPage() {
  const { data, filter } = useStore(), [f, set] = useState(filter), router = useRouter();
  const row = (k: 'cat' | 'status' | 'ext' | 'sort', name: string, items: string[]): ReactNode => <label className="opt"><span>{name}<select value={f[k]} onChange={e => set({ ...f, [k]: e.target.value })}>{items.map(x => <option key={x}>{x}</option>)}</select></span><Icon n="next" /></label>;
  return (
    <>
      <SubTop title="필터" back="/models" />
      <form className="nar" style={{ gap: 12 }} onSubmit={e => { e.preventDefault(); setFilter(f); router.push('/models'); }}>
        {row('cat', '분류', ['전체', ...new Set(data.models.map(m => m.cat))])}{row('status', '상태', ['전체', '출력 필요', '권리 확인', '공개 가능', '게시됨', '보류'])}{row('ext', '파일 형식', ['전체', 'STL', '3MF', 'OBJ', 'STEP', '없음'])}{row('sort', '순서', ['최근', '이름'])}
        <label className="opt"><span>관심 표시한 것만</span><input className="sw" type="checkbox" checked={f.fav} onChange={e => set({ ...f, fav: e.target.checked })} /></label>
        <div className="row" style={{ marginTop: 8 }}><button type="button" className="btn full" onClick={() => set({ ...NO_FILTER, q: f.q })}>초기화</button><button className="btn p full">적용</button></div>
      </form>
    </>
  );
}
