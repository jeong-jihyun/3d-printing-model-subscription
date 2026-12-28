'use client';
import { SubTop } from '@/components/ui';

export default function Oops({ reset }: { reset: () => void }) { return <><SubTop title="문제가 생겼어요" back="/" /><section className="card soon nar" role="alert"><h2>화면을 그리지 못했어요</h2><p className="m">저장한 자료는 그대로 있어요. 다시 열어도 같으면 알려 주세요.</p><div className="wrap"><button className="btn p s" onClick={reset}>다시 열기</button><a className="btn s" href="mailto:mujuk73@gmail.com">문의하기</a></div></section></>; }
