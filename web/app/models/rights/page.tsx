'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PermPick } from '@/components/rights';
import { SubTop, Thumb } from '@/components/ui';
import { rightsIssues } from '@/lib/rights';
import { cur } from '@/lib/rules';
import { setPerms, toast, useStore } from '@/lib/store';
import type { Perm } from '@/lib/types';

/** 직접 만든 모델 여러 개에 같은 이용 조건을 넣는다 */
export default function ManyRights() {
  const { data } = useStore(), router = useRouter(), list = data.models.filter(m => m.rights.origin === '직접 제작' && rightsIssues(m).length), [off, setOff] = useState<string[]>([]), [perms, set] = useState<Perm[]>(['허용', '금지', '금지', '금지']), ids = list.filter(m => !off.includes(m.id)).map(m => m.id);
  return (
    <>
      <SubTop title="이용 조건 한꺼번에" back="/models" />
      {!list.length ? <p className="empty">직접 만든 모델은 모두 정했어요</p> : (
        <form className="nar" onSubmit={e => { e.preventDefault(); const n = ids.length; setPerms(ids, perms); toast(`모델 ${n}개의 조건을 정했어요`); router.replace('/models'); }}>
          <PermPick value={perms} onPick={set} />
          <section className="card"><div className="hd"><h2>모델 {ids.length}개</h2><button type="button" onClick={() => setOff(off.length ? [] : list.map(m => m.id))}>{off.length ? '모두 고르기' : '모두 빼기'}</button></div>{list.map(m => <label className="tick" key={m.id}><input type="checkbox" checked={!off.includes(m.id)} onChange={e => setOff(e.target.checked ? off.filter(x => x !== m.id) : [...off, m.id])} /><Thumb v={cur(m)} className="pic s44" /><span className="g">{m.name}</span></label>)}</section>
          <button className="btn p" disabled={!ids.length}>{ids.length}개에 적용</button><p className="m">리믹스와 의뢰·구매 모델은 원본 조건이 서로 달라 하나씩 정해야 해요.</p>
        </form>
      )}
    </>
  );
}
