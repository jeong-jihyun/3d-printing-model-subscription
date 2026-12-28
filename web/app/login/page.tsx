'use client';
import type { Provider } from '@supabase/supabase-js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SubTop } from '@/components/ui';
import { LOGIN, agree, check, choose, sb, signOut, startAccount, useAccount } from '@/lib/account';
import { toast } from '@/lib/store';

export default function Login() {
  const a = useAccount(), router = useRouter(), [ready, setReady] = useState(false), title = a.step === 'consent' ? '저장 동의' : a.step === 'choose' ? '이 기기의 자료' : '로그인';
  useEffect(() => { void startAccount(true).finally(() => setReady(true)); }, []);
  useEffect(() => { if (a.step === 'in' && (a.at > 0 || a.state === 'offline' || a.state === 'full')) { toast('로그인했어요'); router.replace('/my'); } }, [a.step, a.at, a.state, router]);
  return (
    <>
      <SubTop title={title} back="/my" />
      <div className="nar stack">
        {!LOGIN ? <section className="card"><p>로그인 저장을 준비하고 있어요. 지금은 이 기기에 저장돼요.</p></section> : a.step === 'consent' ? <Consent /> : a.step === 'choose' ? <Choose /> : a.step === 'in' || a.step === 'wait' || !ready
          ? <section className="card stack"><p role="status">{a.state === 'offline' ? '인터넷 연결을 확인해 주세요.' : '자료를 맞추고 있어요'}</p>{a.state === 'offline' && <button className="btn" onClick={() => void check()}>다시 확인</button>}</section> : <Form />}
      </div>
    </>
  );
}
function Form() {
  const [email, setEmail] = useState(''), [sent, setSent] = useState(''), [code, setCode] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [left, setLeft] = useState(0);
  useEffect(() => { // 취소하거나 실패하면 주소에 까닭이 붙어 돌아온다
    const why = new URLSearchParams(location.search).get('error') ?? new URLSearchParams(location.hash.slice(1)).get('error');
    if (why) { setErr(why === 'access_denied' ? '로그인을 취소했어요. 다시 하려면 아래에서 골라 주세요.' : '로그인을 마치지 못했어요. 다시 시도하거나 다른 방법을 골라 주세요.'); history.replaceState(null, '', '/login'); }
    const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(''); }; addEventListener('pageshow', back); return () => removeEventListener('pageshow', back);
  }, []);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  async function social(p: string) { setBusy(p); setErr(''); const { error } = await (await sb()).auth.signInWithOAuth({ provider: p as Provider, options: { redirectTo: `${location.origin}/login` } }); if (error) { setBusy(''); setErr('로그인 화면을 열지 못했어요. 다시 눌러 주세요.'); } }
  async function send(to: string) {
    setBusy('mail'); setErr(''); const { error } = await (await sb()).auth.signInWithOtp({ email: to, options: { shouldCreateUser: true } }); setBusy('');
    if (error) return setErr(error.status === 429 ? '메일을 너무 자주 보냈어요. 잠시 뒤 다시 눌러 주세요.' : error.code === 'email_address_invalid' || error.code === 'validation_failed' ? '이메일 주소를 확인해 주세요.' : '메일을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    setSent(to); setCode(''); setLeft(60);
  }
  async function verify(token: string) {
    setBusy('code'); setErr(''); const { error } = await (await sb()).auth.verifyOtp({ email: sent, token, type: 'email' }); setBusy('');
    if (error) setErr(error.status === 429 ? '너무 여러 번 시도했어요. 잠시 뒤 다시 해 주세요.' : !error.status ? '인터넷 연결을 확인해 주세요.' : '번호가 맞지 않거나 시간이 지났어요. 가장 최근 메일의 번호인지 확인해 주세요.');
  }
  return (
    <>
      <section className="stat"><h2>폰과 PC에서 같은 자료를 보세요</h2><p style={{ textAlign: 'left', border: 0, marginTop: 6 }}>모델, 버전, 출력 기록, 프린터 설정이 이어져요. 3D 원본 파일은 넣은 기기에 남아요.</p></section>
      {err && <p className="err-t" role="alert">{err}</p>}
      {!sent && <div className="stack" style={{ gap: 10 }}>
        <button className="btn full" style={{ background: '#FEE500', color: '#191600', boxShadow: 'none' }} disabled={!!busy} onClick={() => void social('kakao')}>카카오로 로그인</button>
        <button className="btn full" style={{ background: '#03A94D', color: '#fff', boxShadow: 'none' }} disabled={!!busy} onClick={() => void social('custom:naver')}>네이버로 로그인</button>
        <button className="btn full" disabled={!!busy} onClick={() => void social('google')}>Google로 로그인</button>
      </div>}
      <form className="card" onSubmit={e => { e.preventDefault(); if (busy) return; if (!sent) void send(email.trim()); else if (code.length === 6) void verify(code); }}>
        {!sent ? <><div><label className="f" htmlFor="em">이메일로 로그인</label><input className="in" id="em" type="email" required autoComplete="email" inputMode="email" placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} /></div><button className="btn" disabled={!!busy || !email.trim()}>{busy === 'mail' ? '보내고 있어요' : '6자리 번호 받기'}</button></>
          : <><p><b>{sent}</b>로 번호를 보냈어요. 안 보이면 스팸함도 확인해 주세요.</p><div><label className="f" htmlFor="cd">6자리 번호</label><input className="in" id="cd" autoFocus autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setCode(v); if (v.length === 6 && !busy) void verify(v); }} /></div><button className="btn p" disabled={!!busy || code.length < 6}>{busy === 'code' ? '확인하고 있어요' : '로그인'}</button><div className="row"><button type="button" className="btn s full" onClick={() => { setSent(''); setErr(''); }}>이메일 바꾸기</button><button type="button" className="btn s full" disabled={left > 0 || !!busy} onClick={() => void send(sent)}>{left > 0 ? `${left}초 뒤` : '다시 보내기'}</button></div></>}
      </form>
      <p className="m">로그인하지 않아도 모든 기능을 쓸 수 있어요. <Link className="a" href="/privacy">저장하는 정보</Link></p>
    </>
  );
}
function Consent() {
  const { me } = useAccount(), [age, setAge] = useState(false), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  return (
    <section className="card stack">
      <h2>{me?.name}님, 자료를 저장할까요?</h2>
      <label className="row agree"><input type="checkbox" className="ck" checked={age} onChange={e => setAge(e.target.checked)} /><span>만 14세 이상이에요</span></label>
      <label className="row agree"><input type="checkbox" className="ck" checked={ok} onChange={e => setOk(e.target.checked)} /><span>이메일과 이름, 모델 정보와 미리보기 그림, 출력 기록, 권리·게시·공개 일정과 판매 집계, 프린터 설정을 지울 때까지 저장하는 데 동의해요</span></label>
      {err && <p className="err-t" role="alert">{err}</p>}
      <button className="btn p" disabled={!age || !ok || busy} onClick={async () => { setBusy(true); setErr(''); if (!(await agree())) setErr('저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); setBusy(false); }}>{busy ? '저장하고 있어요' : '동의하고 시작하기'}</button>
      <button className="btn" disabled={busy} onClick={() => void signOut(false)}>동의하지 않고 로그아웃</button>
      <p className="m">동의하지 않아도 이 기기에서는 그대로 쓸 수 있어요. <Link className="a" href="/privacy">자세히 보기</Link></p>
    </section>
  );
}
function Choose() {
  const { me } = useAccount(), [sure, setSure] = useState(false);
  return (
    <section className="card stack">
      <h2>이 기기에 있던 자료가 {me?.name}님의 것인가요?</h2><p>내 것이면 계정에 합쳐요. 여러 사람이 쓰는 기기라면 합치지 마세요.</p>
      <button className="btn p" onClick={() => void choose(true)}>내 것이에요, 합치기</button>
      <button className={`btn ${sure ? 'k' : ''}`} onClick={() => { if (sure) void choose(false); else setSure(true); }}>{sure ? '한 번 더 누르면 이 기기의 자료를 지워요' : '합치지 않기'}</button>
      {sure && <p className="m">이 기기에 넣은 모델, 기록, 3D 파일이 지워지고 되돌릴 수 없어요.</p>}
    </section>
  );
}
