'use client';
import { Badge, ExampleNote, LogRow, TabTop } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function Prints() {
  const { data: d } = useStore();
  return <><TabTop title="출력 기록" /><div className="two"><div className="list">{d.logs.map(l => <LogRow key={l.id} l={l} />)}{!d.logs.length && <p className="empty card">아직 출력 기록이 없어요</p>}</div><section className="card soon"><Badge t="2단계 준비 중" tone="pri" /><h2>곧 결과를 기록할 수 있어요</h2><p className="m">출력 설정, 성공·실패 이유, 걸린 시간, 통과한 설정 모음이 이 화면에 들어옵니다.</p></section></div><ExampleNote /></>;
}
