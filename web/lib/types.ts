export type Perm = '허용' | '금지' | '미확인';
export type Origin = '직접 제작' | '리믹스' | '의뢰·구매';
export const PERMS = ['개인 출력', '출력물 판매', '파일 재배포', '수정·리믹스'] as const;
export const ORIGINS: Origin[] = ['직접 제작', '리믹스', '의뢰·구매'];
export const CATS = ['생활용품', '홈 데코', '피규어', '부품', '기타'] as const;
export const UNITS = { mm: 1, cm: 10, inch: 25.4, m: 1000 } as const;
export type Unit = keyof typeof UNITS;

/** 3D 파일을 읽어 계산한 값. 길이 mm, 부피 cm³, 겉넓이 cm² */
export interface MeshStat {
  size: [number, number, number]; // 가로, 세로, 높이
  vol: number;
  area: number;
  tri: number;
  parts: [number, number, number][]; // 부품별 크기
  open: number; // 이어지지 않은 모서리 수(0이면 막힌 모양)
}
export interface Version {
  v: string;
  date: string; // YYYY-MM-DD
  note: string;
  file?: { name: string; bytes: number; ext: string; unit: Unit };
  sample?: string; // 앱에 들어 있는 예시 모양
  stat?: MeshStat;
  thumb?: string;
}
export interface Rights {
  origin: Origin; source: string; perms: Perm[]; // source: 리믹스는 원본 주소, 의뢰·구매는 만든 사람
  lic?: string; proof?: string; // 원본 라이선스, 허락받은 내용
}
export type Cur = '원' | '$' | '€';
/** 판매 사이트에 올린 기록. 같은 사이트는 한 번만 적는다 */
export interface Listing {
  site: string; same: boolean; // same: 라이선스를 목록에서 고르지 않았을 때 내 조건과 같은지
  url?: string; date?: string; price?: number; cur?: Cur; lic?: string; v?: string; terms?: string; down?: boolean; // terms: 약관을 확인한 날, down: 내린 글
}
export interface Model {
  id: string; name: string; cat: string; fav: boolean; versions: Version[]; rights: Rights;
  listings: Listing[]; hold?: string; updated: number; example?: boolean;
  src?: string; // 한꺼번에 등록할 때의 묶음 이름. 같은 묶음의 새 버전을 찾아 붙인다
  use?: string; care?: string; // 쓰임, 주의사항
  ai?: boolean; // AI로 만든 모델. 판매 사이트에 표시해야 하는 곳이 있다
}
/** 출력 설정 한 벌. 성공은 이 조합에만 해당한다 */
export interface Setup { printer: string; mat: string; nozzle: number; layer: number; infill: number; support: boolean }
export interface PrintLog extends Setup {
  id: string; model: string; v: string; printerName?: string; // 프린터를 지워도 기록에 이름이 남도록
  grams: number; mins: number; ok: boolean; why?: string; memo?: string; date: string;
}
export interface Printer { id: string; name: string; bed: [number, number, number] }
export interface Material { id: string; density: number; won: number }
/** 월 공개 일정. log: 날짜를 바꾸거나 넘긴 까닭 */
export interface Drop { id: string; kind: 'drop'; date: string; title: string; models: string[]; done?: string; log?: string[] }
/** 판매 한 줄: d 날짜, t 모델 이름, q 수량(1이면 비움), g 금액, f 수수료(모르면 비움), r 환불, o 주문 번호 */
export interface SaleRow { d: string; t: string; q?: number; g: number; f?: number; r?: number; o?: string }
/** 한 번에 가져온 판매 묶음 */
export interface Sales { id: string; kind: 'sales'; site: string; type: '모델 판매' | '멤버십'; cur: Cur; name: string; at: string; rows: SaleRow[] }
export interface Rates { $?: number; '€'?: number; date: string }
export interface Data {
  ver: 1; models: Model[]; logs: PrintLog[]; drops: Drop[]; sales: Sales[]; rates?: Rates; printers: Printer[]; mats: Material[]; setup: Setup; examples: boolean;
  book?: number; // 처음부터 들어 있는 판매용 모델을 어디까지 넣었는지
}
