'use client';
import { Badge, TabTop } from '@/components/ui';

export default function Membership() {
  // eslint-disable-next-line @next/next/no-img-element
  return <><TabTop title="멤버십" /><section className="ban nar"><img src="/img/gift.webp" alt="" /><Badge t="5단계 준비 중" tone="pri" /><h2>월 공개 일정을 여기서 준비해요</h2></section><p className="m nar" style={{ marginTop: 14 }}>공개일, 모델별 준비 상태, 플랫폼 CSV로 만든 판매 요약이 들어올 자리입니다. 결제와 구독은 각 플랫폼에서 이뤄집니다.</p></>;
}
