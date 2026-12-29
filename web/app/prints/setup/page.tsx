'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Icon } from '@/components/icons';
import { Eq, NoModel } from '@/components/logs';
import { SubTop, Thumb } from '@/components/ui';
import { cost, cur, fitsBed, grams, logsOf, matOf, nextModel, tooThick, usable } from '@/lib/rules';
import { setSetup, toast, useStore } from '@/lib/store';
import type { Setup } from '@/lib/types';

const NOZZLE = [0.2, 0.4, 0.6, 0.8], LAYER = [0.08, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32, 0.4];
export default function Page() { return <Suspense><SetupForm /></Suspense>; }
function SetupForm() {
  const { data: d } = useStore(), router = useRouter(), q = useSearchParams(), from = q.get('m'), back = from && q.get('from') !== 'prints' ? `/models/${from}` : '/prints';
  const [id, setId] = useState(from ?? nextModel(d)?.id ?? d.models[0]?.id), [s, set] = useState<Setup>(() => usable(d, d.setup)), m = d.models.find(x => x.id === id) ?? d.models[0];
  if (!m) return <><SubTop title="출력 설정" back="/prints" /><NoModel back="/prints" /></>;
  const up = (o: Partial<Setup>) => set({ ...s, ...o }), v = cur(m), st = v.stat, bed = d.printers.find(p => p.id === s.printer)!, g = st ? Math.max(1, Math.round(grams(st, matOf(d, s.mat), s.infill))) : 0, last = logsOf(d, m)[0];
  const same = last && (Object.keys(s) as (keyof Setup)[]).every(k => last[k] === s[k]);
  return (
    <>
      <SubTop title="출력 설정" back={back}><button className="btn p s" onClick={() => { setSetup(s); toast('기본 출력 설정으로 저장했어요'); }}>저장</button></SubTop>
      <form className="nar" style={{ gap: 13 }} onSubmit={e => { e.preventDefault(); setSetup(s); router.push(`/prints/log?m=${m.id}`); }}>
        <Eq img={<Thumb v={v} />} label="모델" value={m.id} onChange={setId}>{d.models.map(x => <option key={x.id} value={x.id}>{x.name} {cur(x).v}</option>)}</Eq>
        {/* eslint-disable @next/next/no-img-element */}
        <Eq img={<img className="pic" src="/img/printer.webp" alt="" />} label="프린터" value={s.printer} onChange={printer => up({ printer })}>{d.printers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</Eq>
        <Eq img={<img className="pic" src="/img/spool.webp" alt="" />} label="필라멘트" value={s.mat} onChange={mat => up({ mat })}>{d.mats.map(x => <option key={x.id}>{x.id}</option>)}</Eq>
        {last && !same && <button type="button" className="btn" onClick={() => set(usable(d, { printer: last.printer, mat: last.mat, nozzle: last.nozzle, layer: last.layer, infill: last.infill, support: last.support }))}>이 모델의 지난 설정 불러오기</button>}
        <section className="card stack">
          <div className="halves"><div><label className="f" htmlFor="nz">노즐</label><select className="in" id="nz" value={s.nozzle} onChange={e => up({ nozzle: +e.target.value })}>{NOZZLE.map(x => <option key={x} value={x}>{x.toFixed(1)} mm</option>)}</select></div><div><label className="f" htmlFor="ly">층 높이</label><select className="in" id="ly" value={s.layer} onChange={e => up({ layer: +e.target.value })}>{LAYER.map(x => <option key={x} value={x}>{x.toFixed(2)} mm</option>)}</select></div></div>
          {tooThick(s) && <p className="tip">{s.nozzle}mm 노즐에는 층이 두꺼워요. {(s.nozzle * 0.8).toFixed(2)}mm 이하를 권해요.</p>}
          <label className="row" style={{ minHeight: 48 }}><b style={{ flex: 1 }}>서포트 사용</b><input className="sw" type="checkbox" checked={s.support} onChange={e => up({ support: e.target.checked })} /></label>
          <div><div className="hd" style={{ margin: 0 }}><label htmlFor="inf"><b>채움 밀도</b></label><span className="m">{s.infill}%</span></div><input type="range" id="inf" min={0} max={100} step={5} value={s.infill} onChange={e => up({ infill: +e.target.value })} /></div>
        </section>
        {st ? <p className="tip cool"><b>예상 {s.mat} {g}g · 재료비 약 {Math.round(cost(d, s.mat, g)).toLocaleString()}원</b><br />{fitsBed(st, bed) ? `${bed.name} 베드에 들어가요.` : `${bed.name} 베드보다 커요. 나누거나 크기를 줄여 주세요.`} 서포트 무게는 빠져 있어요.</p> : <p className="tip cool">3D 파일이 없어 예상 무게를 계산하지 못했어요.</p>}
        <button className="btn p"><Icon n="print" />이 설정으로 결과 기록</button><p className="m" style={{ textAlign: 'center' }}>프린터는 직접 켜 주세요. 앱은 설정과 결과를 기록합니다.</p>
      </form>
    </>
  );
}
