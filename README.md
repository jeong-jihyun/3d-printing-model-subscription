# 레이어공작실 (LAYER WORKS)
3D 프린팅 모델의 버전, 시험 출력, 권리 확인을 한곳에서 관리하는 창작자용 웹앱입니다.

- STL · 3MF · OBJ를 넣으면 3D로 돌려 보고 크기, 부피, 예상 무게, 베드에 들어가는지 확인
- 층 미리보기, 버전끼리 겹쳐 비교, 막히지 않은 모서리 알림
- 3D 파일은 서버로 보내지 않고 브라우저에만 저장

## 실행 (Windows PowerShell)
```powershell
git clone https://github.com/jeong-jihyun/3d-printing-model-subscription.git
cd 3d-printing-model-subscription\web
npm install
npm run dev      # http://localhost:3000
npm test
```
설계: [docs/design.md](docs/design.md) · 진행 상황: [docs/인수인계.md](docs/인수인계.md)
