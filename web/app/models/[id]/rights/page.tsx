'use client';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Left, PermPick } from '@/components/rights';
import { Pick, SubTop } from '@/components/ui';
import { ALLOWED, LICENSES, SRC_LICENSES, cleanUrl, rightsIssues } from '@/lib/rights';
import { pass, setRights, toast, useStore } from '@/lib/store';
import { ORIGINS, type Model, type Origin, type Rights } from '@/lib/types';

export default function Page() {
  const { id } = useParams<{ id: string }>(), { data } = useStore(), m = data.models.find(x => x.id === id);
  return m ? <Form m={m} /> : <><SubTop title="권리" back="/models" /><p className="empty">지워졌거나 없는 모델이에요.</p></>;
}
function Form({ m }: { m: Model }) {
  const router = useRouter(), [r, set] = useState<Rights>(m.rights), [err, setErr] = useState(''), up = (x: Partial<Rights>) => set({ ...r, ...x }), remix = r.origin === '리믹스', back = `/models/${m.id}`;
  const left = rightsIssues({ rights: r });
  function save() {
    let source = r.source.trim(); if (remix) { const u = cleanUrl(source); if (u === null) { setErr('주소를 다시 확인해 주세요. 예: https://www.printables.com/model/123'); document.getElementById('src')?.focus(); return; } source = u; }
    setRights(m.id, { ...r, source: r.origin === '직접 제작' ? '' : source, lic: remix ? r.lic : undefined, proof: r.origin === '직접 제작' ? undefined : r.proof?.trim() || undefined });
    toast(left.length ? '저장했어요. 정할 것이 남았어요' : '권리를 정했어요'); pass.tab = '권리'; router.replace(back);
  }
  return (
    <>
      <SubTop title="권리" back={back} />
      <form className="nar" noValidate onSubmit={e => { e.preventDefault(); save(); }}>
        <p><b>{m.name}</b></p>
        <Pick name="origin" legend="만든 방법" items={ORIGINS} value={r.origin} onPick={v => up({ origin: v as Origin })} />
        {r.origin !== '직접 제작' && <div><label className="f" htmlFor="src">{remix ? '원본 모델 주소' : '만든 사람이나 산 곳'}</label><input className="in" id="src" maxLength={300} inputMode={remix ? 'url' : undefined} value={r.source} onChange={e => { up({ source: e.target.value }); setErr(''); }} placeholder={remix ? 'https://' : '예: 김디자인, 2026-12-01 의뢰'} />{err && <p className="err-t" role="alert">{err}</p>}</div>}
        {remix && <div><label className="f" htmlFor="lic">원본 라이선스</label><select className="in" id="lic" value={r.lic ?? ''} onChange={e => up({ lic: e.target.value || undefined })}><option value="">모르겠어요</option>{SRC_LICENSES.map(x => <option key={x}>{x}</option>)}</select>{r.lic && LICENSES[r.lic] && <p className="m" style={{ marginTop: 6 }}>{LICENSES[r.lic].note}</p>}</div>}
        {(r.origin === '의뢰·구매' || (remix && r.lic === ALLOWED)) && <div><label className="f" htmlFor="prf">허락받은 내용</label><textarea className="in" id="prf" maxLength={300} value={r.proof ?? ''} onChange={e => up({ proof: e.target.value })} placeholder="예: 2026-12-20 메일로 유료 판매 허락, 메일함에 보관" /></div>}
        <PermPick value={r.perms} onPick={perms => up({ perms })} />
        {left.length > 0 && <Left list={left} />}
        <button className="btn p">저장</button>
      </form>
    </>
  );
}
