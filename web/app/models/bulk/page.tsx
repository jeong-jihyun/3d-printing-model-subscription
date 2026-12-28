'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Badge, SubTop } from '@/components/ui';
import { decode, parseCsv, plan, sizeOff, type Plan } from '@/lib/bulk';
import { compute, meshError } from '@/lib/mesh/client';
import { fileKey, getFile } from '@/lib/db';
import { fitsBed, grams } from '@/lib/rules';
import { UNITS } from '@/lib/types';
import { addMany, attach, toast, useStore, type Picked } from '@/lib/store';

const MODEL = /\.(stl|3mf|obj)$/i, MAX = 200 * 1048576, TOTAL = 800 * 1048576;
interface Row { p: Plan<File>; picks: { note: string; picked: Picked }[]; lost: { v: string; file: File }[]; warn: string[]; err?: string; on: boolean }
/** 구글 드라이브에서 폴더째 받은 ZIP도 풀어서 쓴다 */
async function open(files: File[]): Promise<File[]> {
  const out: File[] = [];
  for (const f of files) {
    if (!/\.zip$/i.test(f.name)) { out.push(f); continue; }
    const { unzip } = await import('fflate'), buf = new Uint8Array(await f.arrayBuffer()); let sum = 0;
    const box = await new Promise<Record<string, Uint8Array>>((ok, no) => unzip(buf, { filter: x => { const use = (MODEL.test(x.name) || /\.csv$/i.test(x.name)) && !/(^|\/)(__MACOSX|\._)/.test(x.name); if (use) sum += x.originalSize; return use && sum < TOTAL; } }, (e, r) => (e ? no(e) : ok(r))));
    if (sum >= TOTAL) throw new Error('total');
    for (const [n, b] of Object.entries(box)) out.push(new File([b as Uint8Array<ArrayBuffer>], n.split('/').pop()!));
  }
  return out;
}
export default function Bulk() {
  const { data: d } = useStore(), router = useRouter(), [rows, setRows] = useState<Row[] | null>(null), [busy, setBusy] = useState<{ t: string; n: number; of: number } | null>(null), [err, setErr] = useState(''), [list, setList] = useState(false), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  async function read(picked: File[]) {
    if (!picked.length) return; setErr(''); setRows(null); setBusy({ t: '파일을 풀고 있어요', n: 0, of: 1 });
    try {
      const all = await open(picked), csv = all.filter(f => /\.csv$/i.test(f.name)), texts = await Promise.all(csv.map(async f => parseCsv(decode(await f.arrayBuffer())))), table = texts.find(t => t[0] && '모델명' in t[0]) ?? [];
      const ps = plan(all.filter(f => MODEL.test(f.name)), table, d.models); setList(table.length > 0);
      if (!ps.length) { setErr('STL · 3MF · OBJ 파일을 찾지 못했어요. 폴더째 받은 ZIP이나 3D 파일을 골라 주세요.'); setBusy(null); return; }
      const { snapshot } = await import('@/lib/three/viewer'), out: Row[] = [];
      for (const p of ps) {
        if (!live.current) return; setBusy({ t: `${p.name} 확인 중`, n: out.length, of: ps.length });
        const r: Row = { p, picks: [], lost: [], warn: [], on: p.versions.length > 0 };
        for (const x of p.same) { // 다른 기기에서 넣은 모델: 이 기기에 없는 3D 파일을 채운다
          const v = p.model!.versions.find(y => y.v === x.v)!; if (await getFile(fileKey(p.model!.id, x.v))) continue;
          try { const s = (await compute({ ext: v.file!.ext, buf: await x.file.arrayBuffer(), scale: UNITS[v.file!.unit] })).stat; if (!v.stat || (s.tri === v.stat.tri && !sizeOff(v.stat.size, s.size))) { r.lost.push(x); r.on = true; } } catch { /* 읽지 못한 파일은 그대로 둔다 */ }
        }
        for (const v of p.versions) {
          try {
            if (v.file.size > MAX) throw new Error('size');
            const m = await compute({ ext: v.ext, buf: await v.file.arrayBuffer(), scale: 1 }), s = m.stat; let thumb: string | undefined; try { thumb = snapshot(m); } catch { /* 그림 없이 진행 */ }
            r.picks.push({ note: v.note, picked: { file: v.file, ext: v.ext, unit: 'mm', stat: s, thumb } });
            if (v === p.versions[p.versions.length - 1]) {
              if (s.open) r.warn.push(`열린 모서리 ${s.open.toLocaleString()}곳`);
              if (!d.printers.some(x => fitsBed(s, x))) r.warn.push('프린터 베드보다 큼');
              if (sizeOff(v.size, s.size) && !s.parts.some(x => !sizeOff(v.size, x))) r.warn.push('목록과 크기가 다름');
              if (Math.max(...s.size) < 2) r.warn.push('너무 작음. 단위 확인');
            }
          } catch (e) { r.err = (e as Error).message === 'size' ? '200MB가 넘어요' : meshError(e); r.on = false; }
        }
        out.push(r);
      }
      setRows(out);
    } catch (e) { setErr((e as Error).message === 'total' ? '한 번에 800MB까지만 넣을 수 있어요. 나눠서 골라 주세요.' : 'ZIP 파일을 풀지 못했어요. 다시 받아서 넣어 주세요.'); }
    setBusy(null);
  }
  const go = rows?.filter(r => r.on && r.picks.length) ?? [], fill = rows?.filter(r => r.on && r.lost.length) ?? [], bad = rows?.filter(r => r.err).length ?? 0, warn = rows?.filter(r => !r.err && r.warn.length).length ?? 0, have = rows?.filter(r => !r.p.versions.length && !r.lost.length).length ?? 0;
  async function save() {
    setBusy({ t: '저장하고 있어요', n: 0, of: go.length || 1 });
    try { for (const r of fill) for (const x of r.lost) await attach(r.p.model!, r.p.model!.versions.find(v => v.v === x.v)!, x.file);
      if (go.length) await addMany(go.map(r => ({ src: r.p.src, name: r.p.name, cat: r.p.cat, origin: r.p.origin, ai: r.p.ai, use: r.p.use, care: r.p.care, model: r.p.model?.id, versions: r.picks })), n => setBusy({ t: '저장하고 있어요', n, of: go.length })); toast(go.length ? `${go.length}개를 등록했어요` : `모델 ${fill.length}개를 3D로 볼 수 있어요`); router.replace('/models'); }
    catch { setErr('저장 공간이 모자라 하나도 넣지 않았어요. 나눠서 넣어 주세요.'); setBusy(null); }
  }
  return (
    <>
      <SubTop title="한꺼번에 등록" back="/models/new" />
      <div className="nar stack">
        {!busy && <label className="drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void read([...e.dataTransfer.files]); }}>
          <Icon n="up" /><b>{rows ? '다른 파일 고르기' : '파일 여러 개 또는 ZIP 넣기'}</b>{!rows && <small>STL · 3MF · OBJ와 목록.csv를 함께 골라 주세요. 구글 드라이브에서 폴더째 받은 ZIP도 됩니다.</small>}
          <input type="file" multiple className="sr" accept=".stl,.3mf,.obj,.csv,.zip" onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void read(f); }} />
        </label>}
        {busy && <section className="card stack" role="status"><div className="hd" style={{ margin: 0 }}><b>{busy.t}</b><span className="m">{busy.n} / {busy.of}</span></div><progress max={busy.of} value={busy.n} aria-label="진행" /></section>}
        {err && <p className="err-t" role="alert">{err}</p>}
        {!rows && !busy && <section className="card"><h2 style={{ marginBottom: 8 }}>이렇게 묶어요</h2><ul className="how"><li><b>01_clip_v1.stl</b>, <b>01_clip_v2.stl</b>은 한 모델의 v1, v2가 됩니다.</li><li>목록.csv가 있으면 이름과 분류를 거기서 가져옵니다.</li><li>이미 넣은 버전은 건너뛰고 새 버전만 붙입니다. 이 기기에 없는 3D 파일은 채워 넣습니다.</li></ul></section>}
        {rows && !busy && <>
          <section className="card"><dl className="kv"><dt>찾은 모델</dt><dd>{rows.length}개</dd>{warn > 0 && <><dt>확인 필요</dt><dd>{warn}개</dd></>}{bad > 0 && <><dt>읽지 못함</dt><dd>{bad}개</dd></>}{fill.length > 0 && <><dt>3D 파일 채우기</dt><dd>{fill.length}개</dd></>}{have > 0 && <><dt>이미 등록됨</dt><dd>{have}개</dd></>}</dl>{!list && <p className="m" style={{ marginTop: 10 }}>목록.csv가 없어 파일 이름을 모델 이름으로 썼어요.</p>}</section>
          <div className="list">{rows.map((r, i) => {
            const last = r.picks[r.picks.length - 1]?.picked, s = last?.stat, done = !r.p.versions.length && !r.lost.length, only = !r.p.versions.length && !!r.lost.length;
            return <label className="li" key={r.p.src}>
              {(last?.thumb ?? r.p.model?.versions.at(-1)?.thumb) ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="pic" src={last?.thumb ?? r.p.model!.versions.at(-1)!.thumb} alt="" /> : <span className="pic none blank"><Icon n="cube" /></span>}
              <div><b>{r.p.model?.name ?? r.p.name}</b><small>{r.err ?? (done ? '새 버전이 없어요' : only ? '이 기기에 3D 파일을 넣어요' : `${r.p.model ? '새 버전' : r.p.cat} · ${s!.size.map(x => Math.round(x)).join('×')}mm · ${Math.max(1, Math.round(grams(s!, d.mats[0])))}g${r.picks.length > 1 ? ` · 버전 ${r.picks.length}개` : ''}`)}{r.warn.length > 0 && <><br />{r.warn.join(', ')}</>}</small></div>
              {r.err ? <Badge t="제외" tone="bad" /> : done ? <Badge t="있음" /> : r.warn.length > 0 && <Badge t="확인" tone="warn" />}
              {!r.err && !done && <input type="checkbox" className="ck" checked={r.on} aria-label={`${r.p.name} 넣기`} onChange={e => setRows(rows.map((x, k) => (k === i ? { ...x, on: e.target.checked } : x)))} />}
            </label>;
          })}</div>
          <div className="stick"><button className="btn p full" disabled={!go.length && !fill.length} onClick={() => void save()}>{go.length ? `${go.length}개 등록` : fill.length ? `3D 파일 ${fill.length}개 넣기` : '넣을 것이 없어요'}</button></div>
          {go.length > 0 && <p className="m" style={{ textAlign: 'center' }}>등록해도 시험 출력 전으로 시작해요. 직접 뽑아 보고 결과를 남겨 주세요.</p>}
        </>}
      </div>
    </>
  );
}
