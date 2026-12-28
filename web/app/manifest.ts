import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return { name: '레이어공작실', short_name: '레이어공작실', description: '3D 프린팅 모델의 버전, 시험 출력, 권리, 게시를 한곳에서', start_url: '/', display: 'standalone', background_color: '#F4F6FE', theme_color: '#F4F6FE', lang: 'ko', icons: [{ src: '/img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
}
