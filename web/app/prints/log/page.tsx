'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Icon } from '@/components/icons';
import { Eq, NoModel } from '@/components/logs';
import { Pick, SubTop, Thumb } from '@/components/ui';
import { WHY, cur, grams, matOf, nextModel, printerName, setupText, today, usable } from '@/lib/rules';
import { pass, saveLog, toast, useStore } from '@/lib/store';

export default function Page() { return <Suspense><LogForm /></Suspense>; }
function LogForm() {
  const { data: d } = useStore(), router = useRouter(), q = useSearchParams(), from = q.get('m'), old = d.logs.find(l => l.id === q.get('edit'));
  const [id, setId] = useState(old?.model ?? from ?? nextModel(d)?.id ?? d.models[0]?.id), [ok, setOk] = useState<boolean | null>(old ? old.ok : null), [why, setWhy] = useState(old?.why ?? ''), [h, setH] = useState(old ? String(Math.floor(old.mins / 60)) : ''), [mi, setMi] = useState(old ? String(old.mins % 60) : ''), [w, setW] = useState<string | null>(old ? String(old.grams || '') : null), [memo, setMemo] = useState(old?.memo ?? ''), [date, setDate] = useState(old?.date ?? today()), [err, setErr] = useState<{ at: string; t: string } | null>(null);
  const m = d.models.find(x => x.id === id) ?? d.models[0];
  if (!m) return <><SubTop title="출력 결과" back="/prints" /><NoModel back="/prints" /></>;
  const s = old ?? usable(d, d.setup), ver = old ? old.v : cur(m).v, v = m.versions.find(x => x.v === ver) ?? cur(m), est = v.stat ? Math.max(1, Math.round(grams(v.stat, matOf(d, s.mat), s.infill))) : 0, g = w ?? (est ? String(est) : '');
  function submit() {
    const mins = Math.round((+h || 0) * 60 + (+mi || 0)), bad = ok === null ? { at: 'ok', t: '성공인지 실패인지 골라 주세요' } : !ok && !why ? { at: 'why', t: '실패한 이유를 골라 주세요' } : mins < 1 ? { at: 'time', t: '걸린 시간을 적어 주세요' } : null;
    if (bad) { setErr(bad); document.getElementById('at-' + bad.at)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    saveLog({ id: old?.id, model: m.id, v: ver, printer: s.printer, mat: s.mat, nozzle: s.nozzle, layer: s.layer, infill: s.infill, support: s.support, grams: Math.max(0, Math.round(+g || 0)), mins, ok: ok!, why: ok ? undefined : why, memo: memo.trim() || undefined, date: date || today() });
    toast(old ? '기록을 고쳤어요' : ok ? '성공! 이 설정을 저장했어요' : '실패한 이유를 남겼어요'); pass.tab = '출력'; router.replace(`/models/${m.id}`);
  }
  const E = ({ at }: { at: string }) => (err?.at === at ? <p className="err-t" role="alert">{err.t}</p> : null);
  return (
    <>
      <SubTop title={old ? '기록 고치기' : '출력 결과'} back={old || from ? `/models/${m.id}` : '/prints'} />
      <form className="nar" noValidate onSubmit={e => { e.preventDefault(); submit(); }}>
        <div className="stack" style={{ gap: 10 }}>
          {old ? <div className="card eq"><Thumb v={v} /><div><b>{m.name} {ver}</b></div></div> : <Eq img={<Thumb v={v} />} label="모델" value={m.id} onChange={x => { setId(x); setW(null); }}>{d.models.map(x => <option key={x.id} value={x.id}>{x.name} {cur(x).v}</option>)}</Eq>}
          <div className="card"><b>{printerName(d, s)} · {s.mat}</b><br /><small>{setupText(s)}</small>{!old && <Link className="btn s full" style={{ marginTop: 12 }} href={`/prints/setup?m=${m.id}`}>설정 바꾸기</Link>}</div>
        </div>
        <fieldset id="at-ok"><legend>어떻게 나왔나요?</legend><div className="pick big"><label><input type="radio" name="ok" checked={ok === true} onChange={() => { setOk(true); setErr(null); }} /><span><Icon n="ok" />성공</span></label><label className="no"><input type="radio" name="ok" checked={ok === false} onChange={() => { setOk(false); setErr(null); }} /><span><Icon n="x" />실패</span></label></div><E at="ok" /></fieldset>
        {ok === false && <div id="at-why" className="stack"><Pick name="why" legend="실패한 이유" items={Object.keys(WHY)} value={why} onPick={x => { setWhy(x); setErr(null); }} /><E at="why" />{why && <p className="tip">{WHY[why]}</p>}</div>}
        <fieldset id="at-time"><legend>걸린 시간</legend><div className="row"><input className="in" type="number" inputMode="numeric" min={0} max={999} placeholder="0" value={h} onChange={e => { setH(e.target.value); setErr(null); }} aria-label="시간" /><span style={{ flex: 'none' }}>시간</span><input className="in" type="number" inputMode="numeric" min={0} max={59} placeholder="0" value={mi} onChange={e => { setMi(e.target.value); setErr(null); }} aria-label="분" /><span style={{ flex: 'none' }}>분</span></div><E at="time" /></fieldset>
        <div className="halves"><div><label className="f" htmlFor="gr">쓴 재료 <span>g</span></label><input className="in" id="gr" type="number" inputMode="numeric" min={0} max={99999} value={g} onChange={e => setW(e.target.value)} /></div><div><label className="f" htmlFor="dt">날짜</label><input className="in" id="dt" type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} /></div></div>
        {!old && w === null && est > 0 && <p className="m" style={{ marginTop: -8 }}>무게는 예상값이에요. 슬라이서에 나온 값이 있으면 바꿔 주세요.</p>}
        <div><label className="f" htmlFor="memo">메모 <span>선택</span></label><textarea className="in" id="memo" maxLength={300} value={memo} onChange={e => setMemo(e.target.value)} placeholder="다음 버전에서 바꿀 점" /></div>
        <button className="btn p">저장</button>
      </form>
    </>
  );
}
