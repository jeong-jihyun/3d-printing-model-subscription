'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FilePick } from '@/components/filepick';
import { Pick, SubTop } from '@/components/ui';
import { addModel, toast, type Picked } from '@/lib/store';
import { CATS, ORIGINS, type Origin } from '@/lib/types';

export default function NewModel() {
  const router = useRouter(), [name, setName] = useState(''), [mine, setMine] = useState(false), [cat, setCat] = useState<string>(CATS[0]), [origin, setOrigin] = useState<Origin>('직접 제작'), [picked, setPicked] = useState<Picked | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function submit() {
    const n = name.trim(); if (n.length < 2) { setErr('모델 이름을 두 글자 이상 적어 주세요'); return; }
    setBusy(true); try { const id = await addModel({ name: n, cat, origin, picked }); toast('모델을 추가했어요'); router.replace(`/models/${id}`); } catch { setErr('저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.'); setBusy(false); }
  }
  return (
    <>
      <SubTop title="모델 추가" back="/models" />
      <div className="two">
        <FilePick onBusy={setBusy} onPick={p => { setPicked(p); if (p && !mine) setName(p.file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60)); }} />
        <form onSubmit={e => { e.preventDefault(); void submit(); }}>
          <div><label className="f" htmlFor="name">모델 이름</label><input className="in" id="name" maxLength={60} value={name} onChange={e => { setName(e.target.value); setMine(true); setErr(''); }} />{err && <p className="err-t" role="alert">{err}</p>}</div>
          <Pick name="cat" legend="분류" items={CATS} value={cat} onPick={setCat} /><Pick name="origin" legend="만든 방법" items={ORIGINS} value={origin} onPick={v => setOrigin(v as Origin)} />
          <button className="btn p" disabled={busy}>{busy ? '파일을 읽고 있어요' : '저장'}</button><Link className="btn" href="/models/bulk">여러 파일 한꺼번에 등록</Link><p className="m" style={{ textAlign: 'center' }}>파일 없이 이름만 먼저 넣어도 돼요.</p>
        </form>
      </div>
    </>
  );
}
