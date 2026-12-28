'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Mesh } from '@/lib/mesh/build';
import type { Mode, Viewer } from '@/lib/three/viewer';
import { Icon } from './icons';

interface Props { mesh: Mesh | null | undefined; old?: Mesh | null; mode: Mode; color: string; bed: [number, number, number]; flat?: boolean; cut?: number; message?: string; photo?: string; children?: ReactNode }
/** mesh: undefined 읽는 중 · null 보여 줄 모양 없음 */
export function Stage({ mesh, old, mode, color, bed, flat, cut, message, photo, children }: Props) {
  const host = useRef<HTMLDivElement>(null), v = useRef<Viewer | null>(null), [bad, setBad] = useState(false), [up, setUp] = useState(0);
  useEffect(() => {
    let dead = false;
    import('@/lib/three/viewer').then(({ Viewer }) => {
      if (dead || !host.current) return;
      try { v.current = new Viewer(host.current, [...host.current.querySelectorAll<HTMLElement>('.dim')]); setUp(n => n + 1); } catch { setBad(true); }
    }).catch(() => setBad(true));
    return () => { dead = true; v.current?.destroy(); v.current = null; };
  }, []);
  const [bw, bl, bh] = bed;
  useEffect(() => { if (mesh && v.current) v.current.show({ mesh, old, mode, color, bed: [bw, bl, bh], flat }); }, [mesh, old, mode, color, bw, bl, bh, flat, up]);
  useEffect(() => { if (mesh && v.current && cut !== undefined) v.current.cut(cut); }, [mesh, cut, mode, up, bw, bl, bh]);
  return (
    <div className={`stage ${mesh ? '' : 'wait'}`} ref={host}>
      <span className="dim" hidden /><span className="dim" hidden /><span className="dim" hidden />
      {children}
      {bad ? <>{photo && /* eslint-disable-next-line @next/next/no-img-element */ <img className="fb" src={photo} alt="" />}<p className="busy low">이 기기에서는 3D를 돌려 볼 수 없어 사진으로 보여 드려요.</p></> : mesh === undefined ? <p className="busy" role="status"><i />3D 모양을 읽고 있어요</p> : mesh === null && photo ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img className="fb" src={photo} alt="" /><p className="busy low">{message}</p></> : mesh === null ? <p className="busy"><Icon n="file" />{message ?? '3D로 볼 파일이 없어요. 이름만 기록했어요.'}</p> : (
        <div className="vbtn">{(['앞', '옆', '위'] as const).map(x => <button type="button" key={x} onClick={() => v.current?.view(x)}>{x}</button>)}<button type="button" onClick={() => v.current?.zoomBy(0.8)} aria-label="크게">＋</button><button type="button" onClick={() => v.current?.zoomBy(1.25)} aria-label="작게">－</button></div>
      )}
    </div>
  );
}
