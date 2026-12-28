'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { WHY, cost, cur, hm, md, printerName, shareText } from '@/lib/rules';
import { pass, removeLog, toast, useStore } from '@/lib/store';
import type { Data, PrintLog } from '@/lib/types';
import { Icon } from './icons';
import { Badge, Sheet, Thumb } from './ui';

/** 출력 기록 목록. 누르면 자세히 보고 고치거나 지운다 */
export function LogList({ logs, empty = '아직 출력 기록이 없어요', onFix }: { logs: PrintLog[]; empty?: string; onFix?: (l: PrintLog) => void }) {
  const { data: d } = useStore(), [id, setId] = useState<string | null>(null), on = logs.find(l => l.id === id);
  if (!logs.length) return <p className="empty card">{empty}</p>;
  return (
    <>
      <div className="list">{logs.map(l => {
        const m = d.models.find(x => x.id === l.model); if (!m) return null;
        return <button className="li" key={l.id} onClick={() => setId(l.id)}><Thumb v={m.versions.find(v => v.v === l.v) ?? cur(m)} /><div><b>{m.name} {l.v}</b><small>{md(l.date)} · {hm(l.mins)}{l.why && <><br />{l.why}{l.memo && ` · ${l.memo}`}</>}</small></div><Badge t={l.ok ? '성공' : '실패'} tone={l.ok ? 'ok' : 'bad'} /></button>;
      })}</div>
      {on && <LogSheet l={on} onClose={() => setId(null)} onFix={onFix} />}
    </>
  );
}
export const SetupRows = ({ d, l }: { d: Data; l: PrintLog }) => <>
  <dt>프린터</dt><dd>{printerName(d, l)}</dd><dt>재료</dt><dd>{l.mat}{l.grams > 0 && ` ${l.grams}g`}</dd><dt>노즐 / 층 높이</dt><dd>{l.nozzle} / {l.layer}mm</dd><dt>채움 / 서포트</dt><dd>{l.infill}% / {l.support ? '있음' : '없음'}</dd>
</>;
function LogSheet({ l, onClose, onFix }: { l: PrintLog; onClose: () => void; onFix?: (l: PrintLog) => void }) {
  const { data: d } = useStore(), router = useRouter(), [sure, setSure] = useState(false), m = d.models.find(x => x.id === l.model)!, won = cost(d, l.mat, l.grams);
  return (
    <Sheet title={`${m.name} ${l.v}`} onClose={onClose}>
      <div className="stack">
        <div><Badge t={l.ok ? '성공' : `실패 · ${l.why}`} tone={l.ok ? 'ok' : 'bad'} /></div>
        <dl className="kv"><dt>날짜</dt><dd>{l.date}</dd><dt>걸린 시간</dt><dd>{hm(l.mins)}</dd><SetupRows d={d} l={l} />{won > 0 && <><dt>재료비</dt><dd>약 {Math.round(won).toLocaleString()}원</dd></>}</dl>
        {l.memo && <p>{l.memo}</p>}
        {!l.ok && <p className="tip">{WHY[l.why ?? '기타']}</p>}
        {!l.ok && l.v === cur(m).v && <button className="btn p" onClick={() => { onClose(); if (onFix) onFix(l); else { pass.fix = l.memo ?? ''; router.push(`/models/${m.id}`); } }}>고친 새 버전 만들기</button>}
        {!onFix && <Link className="btn" href={`/models/${m.id}`}>모델 보기</Link>}
        <div className="row"><Link className="btn full" href={`/prints/log?edit=${l.id}`}><Icon n="edit" />고치기</Link><button className="btn full danger" onClick={() => { if (!sure) { setSure(true); return; } onClose(); removeLog(l.id); toast('기록을 지웠어요'); }}><Icon n="bin" />{sure ? '한 번 더 누르기' : '지우기'}</button></div>
      </div>
    </Sheet>
  );
}
export function PassCard({ l, n }: { l: PrintLog; n: number }) {
  const { data: d } = useStore(), [text, setText] = useState(''), m = d.models.find(x => x.id === l.model); if (!m) return null;
  const old = l.v !== cur(m).v;
  async function copy() { const t = shareText(d, l); try { await navigator.clipboard.writeText(t); toast('판매 글에 붙여 넣을 설명을 복사했어요'); } catch { setText(t); } }
  return (
    <section className="card">
      <div className="row"><Thumb v={m.versions.find(v => v.v === l.v) ?? cur(m)} className="pic s76" /><div style={{ flex: 1 }}><h3>{m.name} {l.v}</h3><small>{md(l.date)} 성공{n > 1 && ` · ${n}번`} · {hm(l.mins)}</small></div>{old && <Badge t="예전 버전" />}</div>
      <dl className="kv" style={{ margin: '14px 0' }}><SetupRows d={d} l={l} /></dl>
      <button className="btn full s" onClick={() => void copy()}><Icon n="copy" />설명글로 복사</button>
      {text && <Sheet title="설명글" onClose={() => setText('')}><textarea className="in" readOnly rows={6} value={text} onFocus={e => e.target.select()} /></Sheet>}
    </section>
  );
}
export function Eq({ img, label, value, onChange, children }: { img: ReactNode; label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return <label className="card eq">{img}<div><small>{label}</small><select value={value} onChange={e => onChange(e.target.value)}>{children}</select></div><Icon n="next" /></label>;
}
export function NoModel({ back }: { back: string }) {
  return <section className="card soon"><h2>먼저 모델을 넣어 주세요</h2><p className="m">어떤 모델을 뽑았는지 알아야 기록할 수 있어요.</p><div className="wrap"><Link className="btn p s" href="/models/new">모델 추가</Link><Link className="btn s" href={back}>돌아가기</Link></div></section>;
}
