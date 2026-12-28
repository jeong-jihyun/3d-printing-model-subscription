'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { meshOf } from '@/lib/mesh/client';
import { cur, logsOf } from '@/lib/rules';
import { useStore } from '@/lib/store';
import { colorOf } from '@/lib/colors';
import type { Hero as Scene } from '@/lib/three/hero';
import type { Model } from '@/lib/types';
import { Icon } from './icons';

export function HeroCard({ m }: { m: Model }) {
  const { data } = useStore(), host = useRef<HTMLDivElement>(null), sc = useRef<Scene | null>(null), [play, setPlay] = useState(true), [calm, setCalm] = useState(false), [bad, setBad] = useState(false), v = cur(m), l = logsOf(data, m).find(x => !x.ok), key = m.id + v.v;
  const now = useRef(v); now.current = v;
  useEffect(() => {
    let dead = false; const still = matchMedia('(prefers-reduced-motion:reduce)').matches; setCalm(still);
    (async () => {
      const [{ Hero, loadPrinter }, q] = await Promise.all([import('@/lib/three/hero'), meshOf(m.id, now.current)]); const buf = await loadPrinter();
      if (dead || !q || !host.current) return; sc.current = new Hero(host.current, buf, q, colorOf(now.current.sample), still); (window as unknown as { __hero?: Scene }).__hero = sc.current;
    })().catch(() => { if (!dead) setBad(true); }); // 3D를 못 그리는 기기에서는 사진으로 대신한다
    return () => { dead = true; sc.current?.destroy(); sc.current = null; };
  }, [key, m.id]);
  const has = !!(v.sample || v.stat);
  return (
    <section className="hero">
      <div className="scene" ref={host} role="img" aria-label={has ? `노즐이 ${m.name} 모양을 한 층씩 쌓는 3D 장면` : '프린터 그림'}>{(bad || !has) && v.thumb && /* eslint-disable-next-line @next/next/no-img-element */ <img className="fb" src={v.thumb} alt="" />}</div>
      <div className="shade" />
      {has && !calm && !bad && <button className="pz" onClick={() => { sc.current?.play(!play); setPlay(!play); }} aria-label={play ? '움직임 멈추기' : '다시 움직이기'}><Icon n={play ? 'pause' : 'play'} /></button>}
      <div className="tx0">
        {l && <span className="why">{l.v} 실패 · {l.why}</span>}
        <h1>{m.name} {v.v},<br />{l ? '다시 뽑아 볼 차례예요' : '처음 뽑아 볼까요?'}</h1><p>{l?.v === v.v ? l.memo : v.note}</p><Link className="btn r" href={`/prints/setup?m=${m.id}`}>출력 설정하기 <Icon n="next" /></Link>
      </div>
    </section>
  );
}
