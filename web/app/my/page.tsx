'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AccountCard } from '@/components/account';
import { Icon } from '@/components/icons';
import { Sheet, TabTop } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { pack, unpack } from '@/lib/backup';
import { NO_FILTER, mb, passes, printStats, today } from '@/lib/rules';
import { MORE_MATS } from '@/lib/seed';
import { pass, putBack, removeExamples, restoreExamples, setFilter, setMats, setPrinters, toast, useStore } from '@/lib/store';
import type { Printer } from '@/lib/types';

export default function My() {
  const { data: d } = useStore(), [edit, setEdit] = useState<Printer | 'new' | null>(null), [mat, setMat] = useState(false), [ex, setEx] = useState(false), [free, setFree] = useState('');
  const files = d.models.flatMap(m => m.versions).filter(v => v.file), used = files.reduce((n, v) => n + v.file!.bytes, 0), st = printStats(d.logs), account = useAccount();
  useEffect(() => { void navigator.storage?.estimate?.().then(e => { if (e.quota) setFree(mb(e.quota - (e.usage ?? 0)).replace(/(\d+)\.\dMB/, (_, x) => (+x > 1024 ? (+x / 1024).toFixed(0) + 'GB' : x + 'MB'))); }); }, []);
  return (
    <>
      <TabTop title="마이" />
      <div className="two">
        <div className="stack">
          <AccountCard />
          <section className="stat"><h2>나의 통계</h2><div><p>출력<b>{st.n}회</b></p><p>출력 시간<b>{st.mins < 60 ? `${st.mins}분` : `${Math.round(st.mins / 60)}시간`}</b></p><p>성공률<b>{st.rate === null ? '–' : `${st.rate}%`}</b></p></div></section>
          <nav className="card" aria-label="바로 가기">
            <Link className="ln" href="/models" onClick={() => setFilter({ ...NO_FILTER, fav: true })}><Icon n="heart" /><b className="g">관심 모델</b><small>{d.models.filter(m => m.fav).length}개</small><Icon n="next" /></Link>
            <Link className="ln" href="/prints" onClick={() => { pass.prints = '통과 설정'; }}><Icon n="ok" /><b className="g">통과 설정</b><small>{passes(d.logs).length}개</small><Icon n="next" /></Link>
            <Link className="ln" href="/prints/setup"><Icon n="fil" /><b className="g">기본 출력 설정</b><small>{d.setup.mat} · {d.setup.layer}mm</small><Icon n="next" /></Link>
          </nav>
          <section className="card"><h2 style={{ marginBottom: 8 }}>저장</h2><dl className="kv"><dt>모델 / 버전</dt><dd>{d.models.length}개 / {d.models.reduce((n, m) => n + m.versions.length, 0)}개</dd><dt>내 3D 파일</dt><dd>{files.length ? `${files.length}개 · ${mb(used)}` : '없음'}</dd>{free && <><dt>이 기기에 남은 공간</dt><dd>약 {free}</dd></>}</dl><p className="m" style={{ marginTop: 10 }}>{account.step === 'in' ? '모델 정보와 기록은 계정에 저장돼요. 3D 원본 파일은 이 브라우저에만 있으니 따로 보관해 주세요.' : '이 브라우저에만 저장돼요. 브라우저 기록을 지우면 함께 사라지니 원본 파일은 따로 보관해 주세요.'} <Link className="a" href="/privacy">저장하는 정보</Link></p><Backup /></section>
          {d.examples ? <button className="btn" onClick={() => setEx(true)}>예시 모델 지우기</button> : <button className="btn" onClick={() => { restoreExamples(); toast('예시를 다시 넣었어요'); }}>예시 모델 넣기</button>}
        </div>
        <div className="stack">
          <section className="card"><div className="hd"><h2>내 프린터</h2><button onClick={() => setEdit('new')}><Icon n="plus" />추가</button></div>{d.printers.map(p => <button className="ln" key={p.id} onClick={() => setEdit(p)}>{/* eslint-disable-next-line @next/next/no-img-element */}<img className="pic" style={{ width: 64, height: 56 }} src="/img/printer.webp" alt="" /><span className="g"><b>{p.name}</b><br /><small>베드 {p.bed.join(' × ')} mm</small></span><Icon n="next" /></button>)}</section>
          <section className="card"><div className="hd"><h2>재료 단가</h2><button onClick={() => setMat(true)}>고치기</button></div>{d.mats.map(m => <div className="ln" key={m.id}><b className="g">{m.id}</b><span>{m.won.toLocaleString()}원 / kg</span></div>)}</section>
        </div>
      </div>
      {edit && <PrinterSheet p={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {mat && <MatSheet onClose={() => setMat(false)} />}
      {ex && <Sheet title="예시 모델을 지울까요?" onClose={() => setEx(false)}><p style={{ marginBottom: 16 }}>예시 모델과 예시 출력 기록만 지워요. 직접 넣은 모델은 그대로 있고, 예시는 언제든 다시 넣을 수 있어요. 예시에 직접 추가한 버전도 함께 지워집니다.</p><div className="row"><button className="btn full" onClick={() => setEx(false)}>그대로 두기</button><button className="btn k full" onClick={() => { removeExamples(); setEx(false); toast('예시를 지웠어요'); }}>지우기</button></div></Sheet>}
    </>
  );
}
/** 로그인하지 않아도 자료를 옮기거나 지킬 수 있게 파일로 내려받고 다시 넣는다 */
function Backup() {
  const { data: d } = useStore(), [err, setErr] = useState('');
  function down() { const u = URL.createObjectURL(new Blob([pack(d, today())], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `layer-works-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('백업 파일을 만들었어요'); }
  async function up(f?: File) { if (!f) return; setErr(''); const r = f.size < 60 * 1048576 ? unpack(d, await f.text()) : null; if (!r) { setErr('레이어공작실 백업 파일이 아니에요.'); return; } putBack(r.set); toast(`모델 ${r.models}개, 기록 ${r.others}개를 가져왔어요`); }
  return <><div className="row" style={{ marginTop: 14 }}><button className="btn s full" onClick={down}>백업 받기</button><label className="btn s full" style={{ position: 'relative' }}>백업 넣기<input type="file" className="sr" accept=".json,application/json" onChange={e => { void up(e.target.files?.[0]); e.target.value = ''; }} /></label></div>{err ? <p className="err-t" role="alert">{err}</p> : <p className="m" style={{ marginTop: 8 }}>모델 정보와 기록만 담겨요. 3D 원본 파일은 들어 있지 않아요.</p>}</>;
}
function PrinterSheet({ p, onClose }: { p: Printer | null; onClose: () => void }) {
  const { data: d } = useStore(), [name, setName] = useState(p?.name ?? ''), [bed, setBed] = useState((p?.bed ?? [220, 220, 250]).map(String)), ok = name.trim() && bed.every(x => +x >= 50 && +x <= 2000);
  return <Sheet title={p ? '프린터 고치기' : '프린터 추가'} onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (!ok) return; const q: Printer = { id: p?.id ?? crypto.randomUUID(), name: name.trim(), bed: bed.map(Number) as Printer['bed'] }; setPrinters(p ? d.printers.map(x => (x.id === p.id ? q : x)) : [...d.printers, q]); toast('프린터를 저장했어요'); onClose(); }}><div><label className="f" htmlFor="pn">이름</label><input className="in" id="pn" required maxLength={40} value={name} onChange={e => setName(e.target.value)} /></div><div className="bedrow">{['가로', '세로', '높이'].map((n, i) => <div key={n}><label className="f" htmlFor={'b' + i}>{n} <span>mm</span></label><input className="in" id={'b' + i} type="number" inputMode="numeric" min={50} max={2000} required value={bed[i]} onChange={e => setBed(bed.map((x, k) => (k === i ? e.target.value : x)))} /></div>)}</div><button className="btn p">저장</button>{p && d.printers.length > 1 && <button type="button" className="btn danger" onClick={() => { setPrinters(d.printers.filter(x => x.id !== p.id)); toast('프린터를 지웠어요'); onClose(); }}><Icon n="bin" />지우기</button>}</form></Sheet>;
}
function MatSheet({ onClose }: { onClose: () => void }) {
  const { data: d } = useStore(), [list, setList] = useState(d.mats.map(m => ({ ...m, w: String(m.won) }))), more = MORE_MATS.filter(x => !list.some(m => m.id === x.id));
  return (
    <Sheet title="재료 단가" onClose={onClose}><form onSubmit={e => { e.preventDefault(); setMats(list.map(({ w, ...m }) => ({ ...m, won: Math.max(0, Math.round(+w || 0)) }))); toast('단가를 저장했어요'); onClose(); }}>
      {list.map((m, i) => <div key={m.id}><label className="f" htmlFor={'m' + m.id}>{m.id} <span>1kg에 몇 원</span></label><input className="in" id={'m' + m.id} type="number" inputMode="numeric" min={0} max={1000000} required value={m.w} onChange={e => setList(list.map((x, k) => (k === i ? { ...x, w: e.target.value } : x)))} /></div>)}
      {more.length > 0 && <fieldset><legend>재료 더하기</legend><div className="wrap">{more.map(x => <button type="button" className="btn s" key={x.id} onClick={() => setList([...list, { ...x, w: String(x.won) }])}><Icon n="plus" />{x.id}</button>)}</div></fieldset>}
      <button className="btn p">저장</button>
    </form></Sheet>
  );
}
