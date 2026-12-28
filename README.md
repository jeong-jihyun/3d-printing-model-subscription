# 레이어공작실 (LAYER WORKS)
3D 프린팅 모델의 버전, 시험 출력, 권리, 게시, 판매를 한곳에서 관리하는 창작자용 웹앱입니다.

바로 쓰기: https://layer-works-xi.vercel.app

- **모델**: STL · 3MF · OBJ를 3D로 돌려 보고 크기, 예상 무게, 베드에 들어가는지 확인. ZIP으로 한꺼번에 등록
- **출력**: 성공·실패와 이유를 남기고, 성공한 프린터·재료·설정 조합을 모음
- **권리·게시**: 이용 조건을 정하고 판매 사이트에 건 라이선스와 비교. 게시할 글 복사
- **멤버십**: 월 공개 일정, 판매 CSV를 달마다 집계
- **저장**: 로그인하지 않으면 기기에만, 로그인하면 폰과 PC에서 같은 자료. 3D 원본은 서버로 보내지 않음

하지 않는 것: 결제·구독 처리, 판매 사이트 자동 업로드, 법률 판단.

## 실행 (Windows PowerShell)
```powershell
git clone https://github.com/jeong-jihyun/3d-printing-model-subscription.git
cd 3d-printing-model-subscription\web
npm install
npm run dev      # http://localhost:3000
npm test
```
설계: [docs/design.md](docs/design.md) · 진행 상황: [docs/인수인계.md](docs/인수인계.md)
