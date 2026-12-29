'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FilePick } from '@/components/filepick';
import { Icon, type IconName } from '@/components/icons';
import { LogList } from '@/components/logs';
import { RightsTab } from '@/components/rights';
import { Stage } from '@/components/stage';
import { Badge, Heart, Pick, Seg, Sheet, Status, SubTop } from '@/components/ui';
import { compute, meshError, meshOf, type Loaded } from '@/lib/mesh/client';
import { live } from '@/lib/rights';
import { WHY, cur, extOf, fitsBed, grams, hm, logsOf, md, nextVersionName, passed, rightsOk, statusOf } from '@/lib/rules';
import { addVersion, attach, pass as hint, removeLastVersion, removeModel, renameModel, toast, useStore, type Picked } from '@/lib/store';
import { colorOf } from '@/lib/colors';
import type { Mode } from '@/lib/three/viewer';
import { CATS, UNITS, type MeshStat, type Model, type Version } from '@/lib/types';

function useMesh(m: Model | undefined, v: Version | undefined, turn = 0) {
  const [r, set] = useState<{ k: string; mesh: Loaded | null; err?: string }>({ k: '', mesh: null }), k = m && v ? `${m.id}/${v.v}/${turn}` : '';
  useEffect(() => {
    if (!m || !v) return; let dead = false;
    meshOf(m.id, v).then(mesh => { if (!dead) set({ k, mesh }); }).catch(e => { if (!dead) set({ k, mesh: null, err: meshError(e) }); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return k && r.k !== k ? { mesh: undefined, err: undefined } : { mesh: r.mesh, err: r.err };
}
type Tab = '정보' | '출력' | '권리';

export default function Detail() {
  const { id } = useParams<{ id: string }>(), { data: d } = useStore(), router = useRouter(), m = d.models.find(x => x.id === id);
  const [sel, setSel] = useState<string | null>(null), [mode, setMode] = useState<Mode>('모양'), [tab, setTab] = useState<Tab>(hint.tab ?? '정보'), [bedId, setBed] = useState(''), [cut, setCut] = useState(60), [open, setOpen] = useState<'ver' | 'edit' | 'del' | null>(hint.fix !== undefined ? 'ver' : null), [fix, setFix] = useState(hint.fix ?? '');
  useEffect(() => { delete hint.tab; delete hint.fix; }, []);
  const v = m && (m.versions.find(x => x.v === sel) ?? cur(m)), at = m && v ? m.versions.indexOf(v) : 0, pv = at > 0 ? m!.versions[at - 1] : undefined;
  const [turn, setTurn] = useState(0), { mesh, err } = useMesh(m, v, turn), { mesh: old } = useMesh(mode === '비교' ? m : undefined, mode === '비교' ? pv : undefined);
  if (!m || !v) return <><SubTop title="모델" back="/models" /><p className="empty">지워졌거나 없는 모델이에요.</p></>;
  const s = v.stat, bed = d.printers.find(p => p.id === bedId) ?? d.printers[0], L = logsOf(d, m), pass = passed(d, m), ok = rightsOk(m), fail = L.find(l => !l.ok), modes: Mode[] = s ? ['모양', '치수', '층', ...(pv?.stat ? (['비교'] as const) : [])] : [], md0 = modes.includes(mode) ? mode : '모양', layers = s ? Math.max(1, Math.round(s.size[2] / 0.2)) : 1, layer = Math.max(1, Math.round((layers * cut) / 100));
  const away = mesh === null && !err && !!s && !!v.file;
  const steps = [['파일', !!(s || v.file)], ['시험 출력', pass], ['권리 확인', ok], ['게시', live(m).length > 0]] as const, stop = steps.findIndex(x => !x[1]);
  const info = ([['file', '파일 형식', v.sample ? 'STL' : v.file ? `${extOf(v)} · ${v.file.name}` : '파일 없음'], s && ['size', '크기', s.size.map(x => x.toFixed(1)).join(' × ') + ' mm'], s && ['wt', '예상 무게', `PLA 약 ${Math.max(1, Math.round(grams(s, d.mats[0])))} g`], L[0] && ['time', '최근 출력 시간', hm(L[0].mins)], s && ['shape', '모양', s.open ? `열린 곳 ${s.open.toLocaleString()}` : '구멍 없이 닫힘']].filter(Boolean) as [IconName, string, string][]);
  return (
    <>
      <div className="det">
        <div className="stack">
          <Stage photo={v.thumb} mesh={mesh} old={old} mode={md0} color={colorOf(v.sample)} bed={bed?.bed ?? [220, 220, 250]} flat={v.sample?.startsWith('gear')} cut={md0 === '층' ? layer * 0.2 : undefined} message={err ?? (away ? (m.example ? '사진으로 보여 드려요. 3D 파일은 공개하지 않아요.' : '3D 파일은 넣은 기기에 있어요.') : v.file ? `${extOf(v)} 파일은 3D로 볼 수 없어 이름만 기록했어요.` : '아직 3D 파일이 없어요. 새 버전으로 파일을 넣어 보세요.')}>
            <Link className="ic" style={{ left: 14 }} href="/models" aria-label="뒤로"><Icon n="back" /></Link><span className="ic" style={{ right: 14 }}><Heart m={m} /></span>
          </Stage>
          {away && !m.example && <AttachFile m={m} v={v} onDone={() => setTurn(turn + 1)} />}
          {s && !away && <Seg label="3D 보기 방법" items={modes.map(x => [x, x] as const)} value={md0} onPick={setMode} />}
          {s && md0 === '치수' && bed && <div className="row"><select className="in" style={{ flex: 1 }} aria-label="프린터 선택" value={bed.id} onChange={e => setBed(e.target.value)}>{d.printers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>{fitsBed(s, bed) ? <Badge t="베드에 들어가요" tone="ok" /> : <Badge t="나눠야 해요" tone="bad" />}</div>}
          {s && md0 === '층' && <div className="card"><div className="hd" style={{ margin: 0 }}><label htmlFor="lay"><b>층 미리보기</b></label><span className="m">{layer} / {layers}층 · 높이 {Math.min(s.size[2], layer * 0.2).toFixed(1)}mm</span></div><input type="range" id="lay" min={1} max={100} value={cut} onChange={e => setCut(+e.target.value)} /></div>}
          {s && md0 === '비교' && pv?.stat && <Compare a={pv.v} b={v.v} x={pv.stat} y={s} g={q => grams(q, d.mats[0])} />}
        </div>
        <div className="stack side">
          <div className="row" style={{ alignItems: 'flex-start' }}><div style={{ flex: 1 }}><h1 style={{ marginBottom: 9 }}>{m.name} {v.v}</h1><div className="wrap"><Status s={statusOf(d, m)} /><Badge t={m.cat} />{m.example && !m.src && <Badge t="예시" />}{m.ai && <Badge t="AI로 제작" />}</div></div><button className="ic" onClick={() => setOpen('edit')} aria-label="모델 고치기"><Icon n="edit" /></button></div>
          <ol className="flow">{steps.map(([n, y], i) => <li key={n} className={y ? 'y' : i === stop ? 'n' : ''}>{n}</li>)}</ol>
          <Seg<Tab> label="모델 내용" items={[['정보', '정보'], ['출력', `출력 ${L.length}`], ['권리', '권리·게시']]} value={tab} onPick={setTab} />
          {tab === '정보' && <>
            <div className="card info">{info.map(([i, k, x]) => <div className="ln" key={k}><Icon n={i} /><span className="g">{k}</span><b>{x}</b></div>)}</div>
            {(m.use || m.care) && <section className="card stack" style={{ gap: 10 }}>{m.use && <div><h2>쓰임</h2><p>{m.use}</p></div>}{m.care && <div><h2>주의사항</h2><p>{m.care}</p></div>}</section>}
            {s && s.open > 0 && <p className="tip"><b>막히지 않은 모서리가 있어요.</b> 출력하기 전에 슬라이서에서 ‘모델 수리’를 해 보세요.</p>}
            <Link className="btn p" href={`/prints/setup?m=${m.id}`}><Icon n="print" />출력 설정하기</Link><button className="btn" onClick={() => { setFix(''); setOpen('ver'); }}><Icon n="plus" />새 버전 만들기</button>
            <section className="card"><h2 style={{ marginBottom: 6 }}>버전 기록</h2>{[...m.versions].reverse().map(x => <button key={x.v} className={`ln ${x === v ? 'sel' : ''}`} aria-pressed={x === v} onClick={() => { setSel(x.v); if (mode === '비교') setMode('모양'); }}><b style={{ width: 30 }}>{x.v}</b><span className="g">{x.note}</span><small>{md(x.date)}</small></button>)}</section>
          </>}
          {tab === '출력' && <>
            {!pass && <p className="tip" style={fail ? undefined : { background: 'var(--soft)', color: 'var(--navy)' }}><b>{cur(m).v}은 아직 성공 기록이 없어요.</b> {!fail ? '시험 출력을 해 보고 결과를 남겨 주세요.' : fail.v === cur(m).v ? WHY[fail.why ?? '기타'] : `${fail.v}의 ‘${fail.why}’ 문제를 고친 버전이에요. 다시 뽑아 확인해 주세요.`}</p>}
            <LogList logs={L} onFix={l => { setFix(l.memo ?? ''); setOpen('ver'); }} /><Link className="btn p" href={`/prints/log?m=${m.id}`}><Icon n="plus" />결과 기록하기</Link>
          </>}
          {tab === '권리' && <RightsTab m={m} />}
        </div>
      </div>
      {open === 'ver' && <VersionSheet m={m} first={fix} onClose={() => setOpen(null)} onDone={x => { setOpen(null); setSel(x); setMode('모양'); }} />}
      {open === 'edit' && <EditSheet m={m} onClose={() => setOpen(null)} onDelete={() => setOpen('del')} onDrop={() => setSel(null)} />}
      {open === 'del' && <Sheet title="모델을 지울까요?" onClose={() => setOpen(null)}><p style={{ marginBottom: 16 }}>‘{m.name}’의 버전 {m.versions.length}개, 출력 기록 {L.length}개와 이 기기에 저장한 3D 파일이 모두 지워지고 되돌릴 수 없어요.</p><div className="row"><button className="btn full" onClick={() => setOpen(null)}>그대로 두기</button><button className="btn k full" onClick={() => { void removeModel(m.id); toast('모델을 지웠어요'); router.replace('/models'); }}>지우기</button></div></Sheet>}
    </>
  );
}

/** 다른 기기에서 넣은 버전: 같은 파일을 골라 이 기기에서도 3D로 본다 */
function AttachFile({ m, v, onDone }: { m: Model; v: Version; onDone: () => void }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function pick(f?: File) {
    if (!f || !v.file || !v.stat) return; setErr(''); setBusy(true);
    try {
      const s = (await compute({ ext: f.name.split('.').pop()!.toLowerCase(), buf: await f.arrayBuffer(), scale: UNITS[v.file.unit] })).stat;
      if (!f.name.toLowerCase().endsWith('.' + v.file.ext) || s.tri !== v.stat.tri || s.size.some((x, i) => Math.abs(x - v.stat!.size[i]) > 0.2)) setErr(`${v.v}과 다른 파일이에요. ${v.file.name}을 골라 주세요.`);
      else { await attach(m, v, f); onDone(); }
    } catch (e) { setErr(meshError(e)); }
    setBusy(false);
  }
  return <div><label className="btn full" style={{ position: 'relative' }}><Icon n="up" />{busy ? '파일을 읽고 있어요' : '이 기기에도 파일 넣기'}<input type="file" className="sr" accept={'.' + v.file!.ext} disabled={busy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} /></label>{err ? <p className="err-t" role="alert">{err}</p> : <p className="m" style={{ marginTop: 6 }}>{v.file!.name}</p>}</div>;
}
function Compare({ a, b, x, y, g }: { a: string; b: string; x: MeshStat; y: MeshStat; g: (s: MeshStat) => number }) {
  const rows: [string, (s: MeshStat) => string][] = [['가로', s => s.size[0].toFixed(1) + ' mm'], ['세로', s => s.size[1].toFixed(1) + ' mm'], ['높이', s => s.size[2].toFixed(1) + ' mm'], ['부피', s => s.vol.toFixed(1) + ' cm³'], ['예상 무게', s => `약 ${Math.max(1, Math.round(g(s)))} g`]];
  return <div className="card"><p className="m" style={{ marginBottom: 6 }}><b style={{ color: '#B4462F' }}>속의 코랄은 {a}</b>, <b style={{ color: 'var(--pri)' }}>비치는 파랑은 {b}</b></p><table><thead><tr><th scope="col"><span className="sr">항목</span></th><th scope="col">{a}</th><th scope="col">{b}</th></tr></thead><tbody>{rows.map(([n, f]) => <tr key={n}><td>{n}</td><td>{f(x)}</td><td>{f(x) === f(y) ? f(y) : <b style={{ color: 'var(--pri)' }}>{f(y)}</b>}</td></tr>)}</tbody></table></div>;
}
function VersionSheet({ m, first, onClose, onDone }: { m: Model; first: string; onClose: () => void; onDone: (v: string) => void }) {
  const n = nextVersionName(m), [note, setNote] = useState(first), [p, setP] = useState<Picked | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function submit() { if (!note.trim()) { setErr('무엇을 바꿨는지 적어 주세요'); return; } setBusy(true); try { const v = await addVersion(m, note.trim(), p); toast(`${v}을 만들었어요`); onDone(v); } catch { setErr('저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.'); setBusy(false); } }
  return <Sheet title={`${m.name} ${n}`} onClose={onClose}><form onSubmit={e => { e.preventDefault(); void submit(); }}><FilePick onPick={setP} onBusy={setBusy} /><div><label className="f" htmlFor="note">무엇을 바꿨나요?</label><textarea className="in" id="note" maxLength={200} value={note} onChange={e => { setNote(e.target.value); setErr(''); }} placeholder="예: 벽 두께 1.2 → 1.8mm" />{err && <p className="err-t" role="alert">{err}</p>}</div><p className="m">새 버전은 시험 출력에 다시 성공해야 공개할 수 있어요.</p><button className="btn p" disabled={busy}>{busy ? '파일을 읽고 있어요' : `${n} 만들기`}</button></form></Sheet>;
}
function EditSheet({ m, onClose, onDelete, onDrop }: { m: Model; onClose: () => void; onDelete: () => void; onDrop: () => void }) {
  const [name, setName] = useState(m.name), [cat, setCat] = useState(m.cat), [use, setUse] = useState(m.use ?? ''), [care, setCare] = useState(m.care ?? ''), last = cur(m).v, [sure, setSure] = useState(false);
  return <Sheet title="모델 고치기" onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (name.trim().length < 2) return; renameModel(m.id, { name: name.trim(), cat, use: use.trim() || undefined, care: care.trim() || undefined }); toast('고쳤어요'); onClose(); }}><div><label className="f" htmlFor="en">모델 이름</label><input className="in" id="en" minLength={2} maxLength={60} required value={name} onChange={e => setName(e.target.value)} /></div><Pick name="ecat" legend="분류" items={[...new Set([...CATS, m.cat])]} value={cat} onPick={setCat} /><div><label className="f" htmlFor="eu">쓰임 <span>선택</span></label><textarea className="in" id="eu" maxLength={200} value={use} onChange={e => setUse(e.target.value)} /></div><div><label className="f" htmlFor="ec">주의사항 <span>선택</span></label><textarea className="in" id="ec" maxLength={500} value={care} onChange={e => setCare(e.target.value)} /></div><button className="btn p">저장</button>{m.versions.length > 1 && <button type="button" className="btn" onClick={() => { if (!sure) { setSure(true); return; } void removeLastVersion(m); onDrop(); toast(`${last}을 지웠어요`); onClose(); }}>{sure ? `한 번 더 누르면 ${last}이 지워져요` : `마지막 버전 ${last} 지우기`}</button>}<button type="button" className="btn danger" onClick={onDelete}><Icon n="bin" />모델 지우기</button></form></Sheet>;
}
