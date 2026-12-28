import Link from 'next/link';
import { SubTop } from '@/components/ui';

export default function NotFound() { return <><SubTop title="없는 화면" back="/" /><section className="card soon nar"><h2>찾는 화면이 없어요</h2><p className="m">주소가 바뀌었거나 잘못 적혔을 수 있어요.</p><div className="wrap"><Link className="btn p s" href="/">홈으로</Link><Link className="btn s" href="/models">모델 보기</Link></div></section></>; }
