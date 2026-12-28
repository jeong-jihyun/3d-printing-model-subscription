'use client';
import Link from 'next/link';
import { useState } from 'react';
import { LOGIN, erase, signOut, sync, useAccount } from '@/lib/account';
import { toast } from '@/lib/store';
import { Icon } from './icons';
import { Badge, Sheet } from './ui';

export function AccountCard() {
  const a = useAccount(), [open, setOpen] = useState<'out' | 'erase' | null>(null), [busy, setBusy] = useState(false);
  if (!LOGIN) return null;
  if (a.step !== 'in') return <Link className="card row go" href="/login"><span className="av"><Icon n="user" /></span><span style={{ flex: 1 }}><b>{a.step === 'out' ? '로그인' : a.step === 'wait' ? '계정을 확인하고 있어요' : '저장을 시작해 주세요'}</b><br /><small>{a.step === 'out' ? '폰과 PC에서 같은 자료 보기' : a.state === 'offline' ? '인터넷 연결을 확인해 주세요' : '눌러서 이어 가기'}</small></span><Icon n="next" /></Link>;
  const S = { ok: ['저장됨', 'ok'], busy: ['맞추는 중', 'pri'], offline: ['연결 안 됨', 'warn'], full: ['공간 부족', 'bad'] }[a.state];
  async function out(clear: boolean) { setBusy(true); const ok = await signOut(clear); setBusy(false); if (ok) { setOpen(null); toast('로그아웃했어요'); } else toast('아직 올리지 못한 자료가 있어요. 연결을 확인해 주세요'); }
  return (
    <section className="card stack">
      <div className="row"><span className="av"><Icon n="user" /></span><span style={{ flex: 1 }}><b>{a.me?.name}</b><br /><small>{[a.me?.via, a.me?.email].filter(Boolean).join(' · ')}</small></span><Badge t={S[0]} tone={S[1]} /></div>
      {a.state === 'full' && <p className="tip">계정의 저장 공간이 가득 찼어요. 쓰지 않는 모델을 지워 주세요.</p>}
      <div className="row"><button className="btn s full" disabled={a.state === 'busy'} onClick={() => void sync()}>지금 맞추기</button><button className="btn s full" onClick={() => setOpen('out')}>로그아웃</button></div>
      <button className="lnk danger" onClick={() => setOpen('erase')}>서버 자료 지우기</button>
      {open === 'out' && <Sheet title="로그아웃" onClose={() => setOpen(null)}><div className="stack"><p>이 기기에 있는 자료는 어떻게 할까요? 계정에 저장한 자료는 그대로 있어요.</p><button className="btn p" disabled={busy} onClick={() => void out(false)}>이 기기에 남기기</button><button className="btn k" disabled={busy} onClick={() => void out(true)}>이 기기에서 지우기</button><p className="m">지우면 이 기기에 넣은 3D 원본 파일도 사라져요. 함께 쓰는 기기라면 지우는 것이 좋아요.</p></div></Sheet>}
      {open === 'erase' && <Sheet title="서버 자료를 지울까요?" onClose={() => setOpen(null)}><div className="stack"><p>계정에 저장한 모델 정보, 출력 기록, 동의 내역을 지우고 로그아웃해요. 되돌릴 수 없어요. 이 기기의 자료는 남아요.</p><div className="row"><button className="btn full" onClick={() => setOpen(null)}>그대로 두기</button><button className="btn k full" disabled={busy} onClick={async () => { setBusy(true); const ok = await erase(); setBusy(false); setOpen(null); toast(ok ? '서버 자료를 지웠어요' : '지우지 못했어요. 연결을 확인해 주세요'); }}>지우기</button></div></div></Sheet>}
    </section>
  );
}
