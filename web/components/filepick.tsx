'use client';
import { useRef, useState } from 'react';
import type { Loaded } from '@/lib/mesh/client';
import { compute, meshError } from '@/lib/mesh/client';
import { READABLE } from '@/lib/mesh/parse';
import { fitsBed, grams, mb } from '@/lib/rules';
import { useStore, type Picked } from '@/lib/store';
import { UNITS, type Unit } from '@/lib/types';
import { Icon } from './icons';
import { Stage } from './stage';
import { Badge } from './ui';

const MAX = 200 * 1048576, OK = ['stl', '3mf', 'obj', 'step', 'stp'];
export function FilePick({ onPick, onBusy }: { onPick: (p: Picked | null) => void; onBusy: (b: boolean) => void }) {
  const { data } = useStore(), [file, setFile] = useState<File | null>(null), [mesh, setMesh] = useState<Loaded | null | undefined>(null), [unit, setUnit] = useState<Unit>('mm'), [err, setErr] = useState(''), [over, setOver] = useState(false), turn = useRef(0), inp = useRef<HTMLInputElement>(null);
  async function read(f: File | undefined, u: Unit = 'mm') {
    if (!f) return; const ext = f.name.split('.').pop()?.toLowerCase() ?? ''; const my = ++turn.current; setErr('');
    if (!OK.includes(ext)) { setErr('STL · 3MF · OBJ · STEP 파일만 넣을 수 있어요.'); return; }
    if (f.size > MAX) { setErr('200MB보다 큰 파일은 넣을 수 없어요.'); return; }
    if (!f.size) { setErr('빈 파일이에요. 다시 내보내 주세요.'); return; }
    setFile(f); setUnit(u);
    if (!READABLE.includes(ext)) { setMesh(null); onPick({ file: f, ext, unit: u }); return; }
    setMesh(undefined); onPick(null); onBusy(true);
    try {
      const m = await compute({ ext, buf: await f.arrayBuffer(), scale: UNITS[u] }); if (my !== turn.current) return;
      const { snapshot } = await import('@/lib/three/viewer'); let thumb: string | undefined; try { thumb = snapshot(m); } catch { /* 그림 없이 진행 */ }
      setMesh(m); onPick({ file: f, ext, unit: u, stat: m.stat, thumb });
    } catch (e) { if (my !== turn.current) return; setErr(meshError(e)); setFile(null); setMesh(null); onPick(null); }
    finally { if (my === turn.current) onBusy(false); }
  }
  const s = mesh?.stat, big = s ? Math.max(...s.size) : 0, ext = file?.name.split('.').pop()?.toLowerCase() ?? '';
  return (
    <div className="stack">
      <label className="drop" onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]); }} style={over ? { borderColor: 'var(--pri)' } : undefined}>
        <Icon n="up" /><b>{file ? file.name : '3D 파일 넣기'}</b><small>{file ? `${mb(file.size)} · 눌러서 다른 파일로 바꾸기` : 'STL · 3MF · OBJ, 200MB까지. 파일은 이 기기에만 저장돼요.'}</small>
        <input ref={inp} type="file" className="sr" accept=".stl,.3mf,.obj,.step,.stp" onChange={e => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {err && <p className="err-t" role="alert">{err}</p>}
      {file && READABLE.includes(ext) && <Stage mesh={mesh} mode="모양" color="#2450D2" bed={data.printers[0]?.bed ?? [220, 220, 250]} />}
      {file && !READABLE.includes(ext) && <p className="tip">STEP은 3D로 볼 수 없어 이름만 기록해요. 3D로 보려면 STL이나 3MF로 내보내 주세요.</p>}
      {s && file && (
        <section className="card stack">
          <dl className="kv">
            <dt>크기</dt><dd>{s.size.map(x => x.toFixed(1)).join(' × ')} mm</dd><dt>부피</dt><dd>{s.vol.toFixed(1)} cm³</dd><dt>예상 무게</dt><dd>PLA 약 {Math.max(1, Math.round(grams(s, data.mats[0])))} g</dd>
            {s.parts.length > 1 && <><dt>부품</dt><dd>{s.parts.length}개</dd></>}
            {data.printers.map(p => <div key={p.id} style={{ display: 'contents' }}><dt>{p.name}</dt><dd>{fitsBed(s, p) ? <Badge t="들어가요" tone="ok" /> : <Badge t="나눠야 해요" tone="bad" />}</dd></div>)}
          </dl>
          {ext !== '3mf' && <div><label className="f" htmlFor="unit">파일 단위 <span>크기가 이상하면 바꿔 보세요</span></label><select className="in" id="unit" value={unit} onChange={e => void read(file, e.target.value as Unit)}>{Object.keys(UNITS).map(u => <option key={u}>{u}</option>)}</select></div>}
          {(big < 2 || big > 1500) && <p className="tip">가장 긴 쪽이 {big.toFixed(big < 2 ? 2 : 0)}mm예요. 파일 단위가 mm가 아닐 수 있어요.</p>}
          {s.open > 0 && <p className="tip"><b>막히지 않은 모서리가 {s.open.toLocaleString()}곳 있어요.</b> 슬라이서에서 ‘모델 수리’를 하면 안전합니다.</p>}
        </section>
      )}
    </div>
  );
}
