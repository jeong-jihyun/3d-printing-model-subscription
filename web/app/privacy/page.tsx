import { SubTop } from '@/components/ui';

export const metadata = { title: '저장하는 정보' };
const L: [string, string[]][] = [
  ['로그인하지 않으면', ['모든 자료는 쓰고 있는 기기에만 저장되고 서버로 보내지 않아요.']],
  ['로그인하면 저장하는 것', ['계정: 이메일, 이름(별명), 프로필 사진 주소, 로그인 방법과 시각', '작업: 모델 이름과 버전, 크기와 미리보기 그림, 출력 기록, 권리와 게시 정보, 공개 일정, 판매 집계(날짜·모델 이름·금액·주문 번호), 프린터·재료·출력 설정', '판매 CSV의 구매자 이름, 메일, 주소는 읽지도 저장하지도 않아요.', '3D 원본 파일은 저장하지 않아요. 넣은 기기에만 남아요.', '여러 기기에서 이어 쓰는 데에만 써요.']],
  ['보관하는 곳과 기간', ['Supabase의 서울 지역 서버에 보관하고, 화면은 Vercel이 보여 줘요. 두 곳은 저장과 전송만 맡아요.', '지우거나 동의를 거둘 때까지 보관해요. 광고에 쓰거나 팔지 않아요.', '본인만 자기 자료를 읽고 고칠 수 있어요.']],
  ['지우고 싶을 때', ['마이의 ‘서버 자료 지우기’를 누르면 저장한 자료와 동의 내역을 바로 지워요.', '로그인 계정은 같은 운영자의 다른 서비스와 함께 써서 남아 있어요. 계정까지 지우려면 아래로 알려 주세요.']],
  ['그 밖에', ['만 14세 미만은 로그인할 수 없어요. 로그인 없이 쓸 수 있어요.', '내 정보를 보거나, 고치거나, 지우거나, 쓰지 말라고 요청할 수 있어요.']],
];
export default function Privacy() {
  return <><SubTop title="저장하는 정보" back="/my" /><div className="nar stack">{L.map(([t, x]) => <section className="card" key={t}><h2 style={{ marginBottom: 8 }}>{t}</h2><ul className="how">{x.map(y => <li key={y}>{y}</li>)}</ul></section>)}<section className="card"><h2 style={{ marginBottom: 8 }}>문의</h2><p>운영자 정지현, <a className="a" href="mailto:mujuk73@gmail.com">mujuk73@gmail.com</a></p><p className="m">2026년 12월 28일부터 적용</p></section></div></>;
}
