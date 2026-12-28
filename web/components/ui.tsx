'use client';
import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';
import { TONE, cur, md, hm, statusOf, type StatusName } from '@/lib/rules';
import { toggleFav, useStore } from '@/lib/store';
import type { Model, PrintLog, Version } from '@/lib/types';
import { Icon } from './icons';

export const Badge = ({ t, tone = '' }: { t: string; tone?: string }) => <span className={`b ${tone}`}>{t}</span>;
export const Status = ({ s }: { s: StatusName }) => <Badge t={s} tone={TONE[s]} />;
export const Thumb = ({ v, className = 'pic' }: { v: Version; className?: string }) =>
  // eslint-disable-next-line @next/next/no-img-element
  v.thumb ? <img className={className} src={v.thumb} alt="" loading="lazy" /> : <span className={`${className} none`} style={{ display: 'grid', placeItems: 'center', color: '#8FA6E8' }}><Icon n="cube" /></span>;

export function TabTop({ title, children }: { title: string; children?: ReactNode }) { return <header className="top"><h1>{title}</h1>{children}</header>; }
export function SubTop({ title, back, children }: { title: string; back: string; children?: ReactNode }) {
  return <header className="top c"><Link className="ic" href={back} aria-label="뒤로"><Icon n="back" /></Link><h1>{title}</h1>{children ?? <i />}</header>;
}
export function Heart({ m }: { m: Model }) {
  return <button className={`h ${m.fav ? 'on' : ''}`} onClick={() => toggleFav(m.id)} aria-pressed={m.fav} aria-label={`${m.name} 관심 표시`}><Icon n="heart" /></button>;
}
export function Tile({ m }: { m: Model }) {
  const { data } = useStore();
  return <article className="mc"><Link href={`/models/${m.id}`}><Thumb v={cur(m)} /><div className="tx"><h3>{m.name}</h3><Status s={statusOf(data, m)} /></div></Link><Heart m={m} /></article>;
}
export function LogRow({ l }: { l: PrintLog }) {
  const { data } = useStore(), m = data.models.find(x => x.id === l.model); if (!m) return null;
  return <div className="li"><Thumb v={m.versions.find(v => v.v === l.v) ?? cur(m)} /><div><b>{m.name} {l.v}</b><small>{md(l.date)} · {hm(l.mins)}{l.why && <><br />{l.why}{l.memo && ` · ${l.memo}`}</>}</small></div><Badge t={l.ok ? '성공' : '실패'} tone={l.ok ? 'ok' : 'bad'} /></div>;
}
export function Seg<T extends string>({ items, value, onPick, label }: { items: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{items.map(([k, n]) => <button type="button" key={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => onPick(k)}>{n}</button>)}</div>;
}
export function Pick({ name, items, value, onPick, legend }: { name: string; items: readonly string[]; value: string; onPick: (v: string) => void; legend: string }) {
  return <fieldset><legend>{legend}</legend><div className="pick">{items.map(x => <label key={x}><input type="radio" name={name} checked={value === x} onChange={() => onPick(x)} /><span>{x}</span></label>)}</div></fieldset>;
}
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={r} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === r.current) onClose(); }}>
      <div><div className="row" style={{ marginBottom: 16 }}><h2 style={{ flex: 1 }}>{title}</h2><button type="button" className="ic" onClick={onClose} aria-label="닫기"><Icon n="x" /></button></div>{children}</div>
    </dialog>
  );
}
export function ExampleNote() { const { data } = useStore(); return data.examples ? <p className="sample">예시로 넣어 둔 모델이 섞여 있어요. 마이에서 한 번에 지울 수 있습니다.</p> : null; }
