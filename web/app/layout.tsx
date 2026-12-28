import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './globals.css';
import { Shell } from '@/components/shell';

export const metadata: Metadata = { title: { default: '레이어공작실', template: '%s · 레이어공작실' }, description: '3D 프린팅 모델의 버전, 시험 출력, 권리 확인을 한곳에서 관리하는 창작자용 작업실', appleWebApp: { title: '레이어공작실', capable: true }, icons: { apple: '/img/icon-192.png' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#F4F6FE' };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="ko"><body><Shell>{children}</Shell></body></html>; }
