'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { startAccount, watch } from '@/lib/account';
import { start, useStore } from '@/lib/store';
import { Mark } from './icons';

const NAV = [
  ['/', '홈', 'M3.500 10.500 12 3.500l8.500 7V20a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z', 'M9.500 21v-6h5v6'], ['/models', '모델', 'M12 2.500 20.500 7v10L12 21.500 3.500 17V7z', 'M4 7.300 12 11.700l8-4.400M12 11.700v9'],
  ['/prints', '출력', 'M4 4h16v12H4z', 'M12 7.500v3M9.800 10.500h4.400L12 13.300zM8 20.500h8M12 16.500v4'], ['/membership', '멤버십', 'M4 5.500h16V21H4z', 'M4 10h16M8 3v4M16 3v4M9 15.300l2 2 4-4'],
  ['/my', '마이', 'M12 12a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM3.500 21c1-4 4.300-6 8.500-6s7.500 2 8.500 6z', ''],
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(), { toast, broken, ready } = useStore(), [on, setOn] = useState(false);
  useEffect(start, []);
  useEffect(() => { if (!ready) return; void startAccount(); return watch(); }, [ready]);
  useEffect(() => { if (!toast.n) return; setOn(true); const t = setTimeout(() => setOn(false), 2600); return () => clearTimeout(t); }, [toast.n]);
  return (
    <div id="app">
      <nav id="nav" aria-label="주요 메뉴">
        <div className="logo"><Mark /><b>LAYER WORKS</b></div>
        {NAV.map(([href, name, o, t]) => {
          const now = href === '/' ? path === '/' : path.startsWith(href);
          return <Link key={href} href={href} className={now ? 'on' : ''} aria-current={now ? 'page' : undefined}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path className="o" d={o} /><path className="t" d={t} /></svg><span>{name}</span></Link>;
        })}
      </nav>
      <main id="main">
        {broken && <p className="banner err" role="alert"><span>이 브라우저에 저장할 수 없어요. 시크릿 창이거나 저장 공간이 부족할 수 있어요. 창을 닫으면 내용이 사라집니다.</span></p>}
        {ready ? children : <div style={{ paddingTop: 66 }}><div className="skel" role="status" aria-label="불러오는 중" /></div>}
      </main>
      <div id="toast" role="status" className={on ? 'on' : ''}>{toast.text}</div>
    </div>
  );
}
