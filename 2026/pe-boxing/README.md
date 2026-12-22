# 원투 3D — 카메라 복싱 (체육 수행평가)

태블릿 카메라로 몸 동작을 인식해 3D 스파링 봇과 복싱하는 웹 게임.

- `index.html` 프로젝트 소개 · `game.html` 3D 게임 · `classic.html` 2D 클래식 버전
- `js/` — `tracker.js`(카메라→관절→필터→펀치 동작 판정·종류 구분), `boxer.js`(모션캡처 + IK·스프링 덧입히기), `fx.js`(후처리·파편), `game.js`(규칙·연출·HUD), `audio.js`(합성 효과음·코치 음성)
- `vendor/` — three.js r187, MediaPipe Tasks Vision 0.10.35 (외부 CDN이 막혀도 동작하도록 함께 포함)
- `assets/boxer.glb` — three.js 예제의 X Bot 마네킹 + Mixamo 복싱 동작 12종(대기·잽·원투·훅·어퍼·가드·피격 2종·KO·기상·승리·패배)을 이 뼈대에 맞게 리타깃하고 좌우 반전본을 더한 파일. 원본 FBX는 올리지 않음.
- 포즈 모델(`pose_landmarker_lite.task`)은 첫 실행 때 Google 서버에서 받아 브라우저에 저장

## 경기 규칙 (아마추어 복싱 참고)
- 3라운드 · 라운드 사이 휴식
- 다운 → 주심 10카운트, 못 일어나면 KO / 한 라운드 3다운 TKO
- 끝까지 가면 심판 3명이 라운드마다 10점 만점 채점(10-9, 다운 1번마다 1점 더 감점) → 판정
