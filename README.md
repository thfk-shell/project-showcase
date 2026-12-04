# Project Showcase

학교 수행평가, 실험, 인터랙티브 웹 프로그램을 공개하는 전시관입니다.

## 프로젝트

### 2026 — 역학과 에너지 / 물리 활동: 전자기기 냉각 기술 탐구

- [프로젝트 소개](2026/physics-cooling/)
- [탐구 주제 선정 홈페이지](2026/physics-cooling/topics.html)
- [ThermoLab 1.2](2026/physics-cooling/thermolab.html)

**게시 완료:** 두 프로그램의 HTML 원본을 저장소에 추가했습니다.

```text
index.html
2026/
  physics-cooling/
    index.html
    topics.html        # 탐구 주제 선정 6선 원본
    thermolab.html     # ThermoLab 1.2 원본
.nojekyll
```

### 2026 — 진로 자유활동: VOID9 × Keyboard Studio

- [제품 소개 페이지](2026/void9/)
- [3D 배선 가이드](2026/void9/3d-guide/)
- 하드웨어 및 앱 소스 저장소는 현재 비공개로 유지하며, **소개 웹페이지만 공개**합니다.

### 2026 — 하이브리드 동아리 발표회 준비: 주제 선정 게시판

- [주제 선정 게시판](2026/game-portal/) — 부원들이 학교 계정으로 로그인해 자기 게임 주제를 적는 운영 도구
- 이름·학번은 페이지 소스에 없고, 접근 권한이 있는 Firebase 데이터베이스에서만 불러옵니다.

### 2026 — 하이브리드 동아리 발표회: 하이브리드 게임 포털

- [하이브리드 게임 포털](2026/hybrid-game-portal/) — 부원들이 AI와 함께 만든 웹게임을 올리고, 발표회 날 컴퓨터실에서 플레이·별점·한줄평을 받는 포털
- 개발자 스튜디오(학교 계정)에서 게임을 올리고, 관리자 검토 뒤 공개됩니다. 게임은 포털과 분리된 sandbox iframe에서만 실행됩니다.
- 공개 범위(사이트 공개·점검, 플레이 모두·컴퓨터실·개발자만)와 수정 마감은 Firebase 보안 규칙이 서버에서 지킵니다. 플레이 전 본인 확인 정보는 관리자만 읽을 수 있고, 페이지 소스에는 들어 있지 않습니다.

## 배포

GitHub 저장소 → Settings → Pages → Build and deployment → Deploy from a branch → main / (root) 설정.

배포 주소: `https://thfk-shell.github.io/project-showcase/`

## 공개 관련 주의

- 개인 이름, 학번, 연락처, API 토큰, 패스워드는 포함하지 않습니다.
- 정적 HTML 프로그램은 인증된 데이터 서버가 없으므로 개별 브라우저의 측정 데이터가 자동으로 공유되지 않습니다.
- 시험용 예시 값과 실제 측정값을 혼동하지 않습니다.
- 공개용 라이선스는 지정하지 않았습니다. 공개 저장소라는 사실만으로 무제한 재사용 허가가 부여되지는 않습니다.
