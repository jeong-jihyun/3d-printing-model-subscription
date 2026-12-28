const P = {
  pause: 'M9 6v12M15 6v12', play: 'M8 5.5v13l10.500-6.500z', plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', find: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.200 16.200 21 21',
  up: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', x: 'M6 6l12 12M18 6 6 18', ok: 'M5 12.500 10 17.500 19.500 7', heart: 'M12 20.500C5 15.800 3 12.500 3 9a4.800 4.800 0 0 1 9-2.300A4.800 4.800 0 0 1 21 9c0 3.500-2 6.800-9 11.500z',
  fil: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', file: 'M6 3h8l4 4v14H6zM14 3v4h4', size: 'M4 20V4M4 20h16M8 16 19 5M14 5h5v5', wt: 'M6 9h12l2 11H4zM9 9a3 3 0 1 1 6 0', time: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
  print: 'M4 4h16v12H4zM12 7.500v3M9.800 10.500h4.400L12 13.300zM8 20.500h8M12 16.500v4', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  user: 'M12 12a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM3.500 21c1-4 4.300-6 8.500-6s7.500 2 8.500 6', shape: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9', edit: 'M4 20h4L19.500 8.500l-4-4L4 16zM13 7l4 4', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', cube: 'M12 2.500 20.500 7v10L12 21.500 3.500 17V7zM4 7.300 12 11.700l8-4.400M12 11.700v9',
} as const;
export type IconName = keyof typeof P;
export const Icon = ({ n }: { n: IconName }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
export const Mark = () => (
  <svg className="mark" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 2 33 10 18 18 3 10z" fill="#9DB4F4" /><path d="M3 10l15 8v16L3 26z" fill="#5E82E4" /><path d="M33 10 18 18v16l15-8z" fill="#3157C8" /><path d="M3 18l15 8 15-8" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" /></svg>
);
