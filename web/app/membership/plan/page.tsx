'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Icon } from '@/components/icons';
import { SubTop, Thumb } from '@/components/ui';
import { cannotJoin, nextMonthDate, notReady, sortDrops } from '@/lib/drops';
import { cur, today } from '@/lib/rules';
import { removeDrop, saveDrop, toast, useStore } from '@/lib/store';

export default function Page() { return <Suspense><Form /></Suspense>; }
function Form() {
  const { data: d } = useStore(), router = useRouter(), id = useSearchParams().get('d'), old = d.drops.find(x => x.id === id), last = sortDrops(d.drops).at(-1);
  const [date, setDate] = useState(old?.date ?? (last && last.date >= today() ? nextMonthDate(last.date) : nextMonthDate(today()))), [title, setTitle] = useState(old?.title ?? ''), [ids, setIds] = useState<string[]>(old?.models ?? []), [why, setWhy] = useState(''), [sure, setSure] = useState(false), [err, setErr] = useState('');
  const moved = !!old && old.date !== date, used = new Set(d.drops.filter(x => x.id !== old?.id).flatMap(x => x.models)), can = d.models.filter(m => ids.includes(m.id) || (!cannotJoin(m) && !used.has(m.id))), no = d.models.filter(m => !can.includes(m) && !used.has(m.id));
  function save() {
    if (!date) { setErr('공개일을 골라 주세요'); return; } if (d.drops.some(x => x.id !== old?.id && x.date === date)) { setErr('그날에는 이미 다른 공개가 있어요'); return; }
    saveDrop({ id: old?.id ?? crypto.randomUUID(), kind: 'drop', date, title: title.trim(), models: ids, done: old?.done, log: moved ? [...(old.log ?? []), `${today()} 공개일 ${old.date.slice(5).replace('-', '/')} → ${date.slice(5).replace('-', '/')}${why.trim() ? `: ${why.trim()}` : ''}`] : old?.log });
    toast(old ? '일정을 고쳤어요' : '공개일을 정했어요'); router.replace('/membership');
  }
  return (
    <>
      <SubTop title={old ? '공개 일정 고치기' : '공개일 정하기'} back="/membership" />
      <form className="nar" noValidate onSubmit={e => { e.preventDefault(); save(); }}>
        <div><label className="f" htmlFor="pd">공개일</label><input className="in" id="pd" type="date" value={date} onChange={e => { setDate(e.target.value); setErr(''); }} />{err && <p className="err-t" role="alert">{err}</p>}</div>
        {moved && <div><label className="f" htmlFor="pw">날짜를 바꾼 까닭 <span>선택</span></label><input className="in" id="pw" maxLength={100} value={why} onChange={e => setWhy(e.target.value)} placeholder="예: 시험 출력을 한 번 더 해야 함" /></div>}
        <div><label className="f" htmlFor="pt">이름 <span>선택</span></label><input className="in" id="pt" maxLength={40} value={title} onChange={e => setTitle(e.target.value)} placeholder="예: 1월 책상 정리 세트" /></div>
        <section className="card"><div className="hd"><h2>공개할 모델 {ids.length}개</h2></div>
          {can.map(m => { const w = notReady(d, m); return <label className="tick" key={m.id}><input type="checkbox" checked={ids.includes(m.id)} onChange={e => setIds(e.target.checked ? [...ids, m.id] : ids.filter(x => x !== m.id))} /><Thumb v={cur(m)} className="pic s44" /><span className="g"><b>{m.name}</b>{w && <><br /><small>{w}</small></>}</span></label>; })}
          {!can.length && <p className="m">넣을 수 있는 모델이 없어요. 권리를 먼저 정해 주세요.</p>}{used.size > 0 && <p className="m" style={{ marginTop: 8 }}>다른 공개에 넣은 모델은 빼고 보여요.</p>}</section>
        {no.length > 0 && <details className="card"><summary>넣을 수 없는 모델 {no.length}개</summary>{no.map(m => <Link className="ln" key={m.id} href={`/models/${m.id}/rights`}><span className="g"><b>{m.name}</b><br /><small>{cannotJoin(m)}</small></span><Icon n="next" /></Link>)}</details>}
        <button className="btn p">저장</button>
        {old && <button type="button" className="btn danger" onClick={() => { if (!sure) { setSure(true); return; } removeDrop(old.id); toast('공개 일정을 지웠어요'); router.replace('/membership'); }}><Icon n="bin" />{sure ? '한 번 더 누르기' : '일정 지우기'}</button>}
      </form>
    </>
  );
}
