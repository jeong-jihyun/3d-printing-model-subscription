'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { Pick, Seg, SubTop } from '@/components/ui';
import { decode } from '@/lib/bulk';
import { CURS, SITES } from '@/lib/rights';
import { today } from '@/lib/rules';
import { FIELDS, curOf, fresh, guess, orderOf, read, table, type Field, type Map_, type Order } from '@/lib/sales';
import { addSales, pass, toast, useStore } from '@/lib/store';
import type { Cur, Sales } from '@/lib/types';

const TYPES = ['모델 판매', '멤버십'] as const, ETC = '직접 입력';
export default function Page() { return <Suspense><Which /></Suspense>; }
function Which() { return useSearchParams().get('hand') ? <Hand /> : <Csv />; }
function useSite() { const [site, setSite] = useState(''), [name, setName] = useState(''); return { value: site === ETC ? name.trim() : site, set: setSite, ui: <><Pick name="site" legend="판매한 곳" items={[...SITES, ETC]} value={site} onPick={setSite} />{site === ETC && <div><label className="f" htmlFor="sn">사이트 이름</label><input className="in" id="sn" maxLength={40} value={name} onChange={e => setName(e.target.value)} /></div>}</> }; }
const Type = ({ v, set }: { v: Sales['type']; set: (x: Sales['type']) => void }) => <Seg label="종류" items={TYPES.map(x => [x, x] as const)} value={v} onPick={set} />;
const Money = ({ v, set, id }: { v: Cur; set: (c: Cur) => void; id: string }) => <div><label className="f" htmlFor={id}>돈 단위</label><select className="in" id={id} value={v} onChange={e => set(e.target.value as Cur)}>{Object.keys(CURS).map(c => <option key={c}>{c}</option>)}</select></div>;

function Csv() {
  const { data: d } = useStore(), router = useRouter(), site = useSite(), [type, setType] = useState<Sales['type']>('모델 판매'), [cur, setCur] = useState<Cur>('$'), [file, setFile] = useState<{ name: string; head: string[]; body: string[][] } | null>(null), [map, setMap] = useState<Map_>({} as Map_), [order, setOrder] = useState<Order | null>(null), [net, setNet] = useState(false), [err, setErr] = useState('');
  async function open(f?: File) {
    if (!f) return; setErr(''); setFile(null);
    if (/\.xlsx?$/i.test(f.name)) { setErr('엑셀 파일은 아직 읽지 못해요. 엑셀에서 ‘CSV UTF-8’로 저장해 주세요.'); return; } if (f.size > 10 * 1048576) { setErr('10MB보다 큰 파일은 기간을 나눠서 내려받아 주세요.'); return; }
    const all = table(decode(await f.arrayBuffer())), wide = Math.max(0, ...all.slice(0, 30).map(r => r.filter(Boolean).length)), at = all.findIndex(r => r.filter(Boolean).length >= Math.max(2, wide - 1)); // 제목 줄 앞의 안내 문구는 건너뛴다
    if (at < 0 || all.length < at + 2) { setErr('판매 줄을 찾지 못했어요. 판매 사이트에서 받은 CSV인지 확인해 주세요.'); return; }
    const head = all[at], body = all.slice(at + 1), g = guess(head), hit = SITES.find(s => f.name.toLowerCase().includes(s.toLowerCase().replace('3d', ''))), c = curOf([head.join(' '), ...body.slice(0, 5).map(r => r.join(' '))].join(' '));
    if (hit) site.set(hit); if (c) setCur(c); setMap(g); setNet(/net|earning|payout|정산|수익/i.test(head[g.gross] ?? '')); setOrder(null); setFile({ name: f.name.slice(0, 80), head, body });
  }
  const r = useMemo(() => {
    if (!file) return null; const o = map.date >= 0 ? orderOf(file.body.map(x => x[map.date] ?? '')) : undefined, ask = o === null, got = map.date >= 0 && map.gross >= 0 ? read(file.body, map, o ?? order ?? '월/일', net) : { rows: [], bad: file.body.length };
    const add = fresh(d.sales, site.value, type, cur, got.rows), ds = add.map(x => x.d).sort(); return { ask, ...got, add, from: ds[0], to: ds.at(-1), gross: Math.round(add.reduce((s, x) => s + x.g, 0) * 100) / 100, back: Math.round(add.reduce((s, x) => s + (x.r ?? 0), 0) * 100) / 100 };
  }, [file, map, order, net, d.sales, site.value, type, cur]);
  function save() {
    if (!file || !r) return; const e = !site.value ? '판매한 곳을 골라 주세요' : map.date < 0 || map.gross < 0 ? '날짜와 판매 금액 칸을 골라 주세요' : r.ask && !order ? '날짜 순서를 골라 주세요' : !r.add.length ? '새로 넣을 줄이 없어요' : ''; if (e) { setErr(e); return; }
    addSales({ site: site.value, type, cur, name: file.name, rows: r.add }); toast(`${r.add.length.toLocaleString()}줄을 더했어요`); pass.member = '판매'; router.replace('/membership');
  }
  const back = () => { pass.member = '판매'; };
  return (
    <>
      <div onClick={back}><SubTop title="판매 CSV 넣기" back="/membership" /></div>
      <form className="nar" noValidate onSubmit={e => { e.preventDefault(); save(); }}>
        <label className="drop"><Icon n="up" /><b>{file ? file.name : 'CSV 파일 넣기'}</b><small>{file ? `${file.body.length.toLocaleString()}줄 · 눌러서 다른 파일로 바꾸기` : '구매자 이름과 메일은 읽지 않아요'}</small><input type="file" className="sr" accept=".csv,.tsv,.txt,text/csv" onChange={e => { void open(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {file && r && <>
          {site.ui}<fieldset><legend>종류</legend><Type v={type} set={setType} /></fieldset>
          <section className="card"><h2>칸 맞추기</h2><p className="m" style={{ marginBottom: 6 }}>짐작해서 골라 두었어요. 다르면 바꿔 주세요.</p>{(Object.keys(FIELDS) as Field[]).map(k => <label className="ln" key={k}><span className="g"><b>{FIELDS[k]}</b>{map[k] >= 0 && <><br /><small>{(file.body.find(x => x[map[k]])?.[map[k]] ?? '빈칸').slice(0, 24)}</small></>}</span><select className="in" style={{ width: '54%' }} aria-label={FIELDS[k]} value={map[k]} onChange={e => { setMap({ ...map, [k]: +e.target.value }); setErr(''); }}><option value={-1}>없음</option>{file.head.map((h, i) => <option key={i} value={i}>{h || `${i + 1}번째 칸`}</option>)}</select></label>)}</section>
          <label className="tick" style={{ border: 0 }}><input type="checkbox" checked={net} onChange={e => setNet(e.target.checked)} /><span className="g">판매 금액이 수수료를 이미 뺀 값이에요</span></label>
          {r.ask && <fieldset><legend>날짜 순서</legend><Seg label="날짜 순서" items={[['월/일', '월/일/년'], ['일/월', '일/월/년']] as const} value={(order ?? '') as Order} onPick={x => { setOrder(x); setErr(''); }} /><p className="m" style={{ marginTop: 6 }}>파일의 날짜만으로는 월과 일을 구분할 수 없어요.</p></fieldset>}
          <Money v={cur} set={setCur} id="cu" />
          <section className="card"><h2 style={{ marginBottom: 8 }}>넣기 전에 확인</h2><dl className="kv"><dt>새로 더할 줄</dt><dd>{r.add.length.toLocaleString()}줄</dd>{r.rows.length > r.add.length && <><dt>이미 있어서 뺀 줄</dt><dd>{(r.rows.length - r.add.length).toLocaleString()}줄</dd></>}{r.bad > 0 && <><dt>읽지 못한 줄</dt><dd>{r.bad.toLocaleString()}줄</dd></>}{r.from && <><dt>기간</dt><dd>{r.from === r.to ? r.from : `${r.from} ~ ${r.to}`}</dd></>}<dt>판매 합계</dt><dd>{CURS[cur](r.gross)}</dd>{r.back > 0 && <><dt>환불 합계</dt><dd>{CURS[cur](r.back)}</dd></>}<dt>수수료</dt><dd>{net ? '이미 뺌' : map.fee < 0 ? '미입력' : '칸에서 읽음'}</dd></dl></section>
        </>}
        {err && <p className="err-t" role="alert">{err}</p>}
        {file && <button className="btn p">더하기</button>}
      </form>
    </>
  );
}
function Hand() {
  const router = useRouter(), site = useSite(), [type, setType] = useState<Sales['type']>('멤버십'), [cur, setCur] = useState<Cur>('$'), [date, setDate] = useState(today()), [g, setG] = useState(''), [f, setF] = useState(''), [n, setN] = useState('1'), [t, setT] = useState(''), [err, setErr] = useState('');
  function save() {
    const e = !site.value ? '판매한 곳을 골라 주세요' : !(+g > 0) ? '금액을 적어 주세요' : !date ? '날짜를 골라 주세요' : ''; if (e) { setErr(e); return; }
    addSales({ site: site.value, type, cur, name: `직접 적음 ${CURS[cur](+g)}`, rows: [{ d: date, t: t.trim(), g: +g, ...(f.trim() !== '' && { f: Math.abs(+f) }), ...(+n > 1 && { q: Math.round(+n) }) }] }); toast('판매를 적었어요'); pass.member = '판매'; router.replace('/membership');
  }
  return (
    <>
      <div onClick={() => { pass.member = '판매'; }}><SubTop title="판매 직접 적기" back="/membership" /></div>
      <form className="nar" noValidate onSubmit={e => { e.preventDefault(); save(); }}>
        {site.ui}<fieldset><legend>종류</legend><Type v={type} set={setType} /></fieldset>
        <div className="halves"><div><label className="f" htmlFor="hg">금액</label><input className="in" id="hg" type="number" inputMode="decimal" min={0} step="any" value={g} onChange={e => { setG(e.target.value); setErr(''); }} /></div><Money v={cur} set={setCur} id="hc" /></div>
        <div className="halves"><div><label className="f" htmlFor="hf">수수료 <span>모르면 비움</span></label><input className="in" id="hf" type="number" inputMode="decimal" min={0} step="any" value={f} onChange={e => setF(e.target.value)} /></div><div><label className="f" htmlFor="hn">{type === '멤버십' ? '멤버 수' : '판매 수'}</label><input className="in" id="hn" type="number" inputMode="numeric" min={1} value={n} onChange={e => setN(e.target.value)} /></div></div>
        <div><label className="f" htmlFor="hd">날짜</label><input className="in" id="hd" type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} /></div>
        {type === '모델 판매' && <div><label className="f" htmlFor="ht">모델 이름 <span>선택</span></label><input className="in" id="ht" maxLength={100} value={t} onChange={e => setT(e.target.value)} /></div>}
        {err && <p className="err-t" role="alert">{err}</p>}<button className="btn p">저장</button>
      </form>
    </>
  );
}
