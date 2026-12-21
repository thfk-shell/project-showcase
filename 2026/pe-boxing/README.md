# 원투 3D — 카메라 복싱 (체육 수행평가)

태블릿 카메라로 몸 동작을 인식해 3D 스파링 봇과 복싱하는 웹 게임.

- `index.html` 프로젝트 소개 · `game.html` 3D 게임 · `classic.html` 2D 클래식 버전
- `js/` — `tracker.js`(카메라→관절→필터→주먹 속도), `boxer.js`(IK·스프링으로 만든 복싱 동작), `fx.js`(후처리·파편), `game.js`(규칙·연출·HUD), `audio.js`(합성 효과음·코치 음성)
- `vendor/` — three.js r187, MediaPipe Tasks Vision 0.10.35 (외부 CDN이 막혀도 동작하도록 함께 포함)
- `assets/xbot.glb` — three.js 예제의 X Bot 마네킹(Mixamo 캐릭터), 애니메이션을 빼고 용량을 줄인 버전
- 포즈 모델(`pose_landmarker_lite.task`)은 첫 실행 때 Google 서버에서 받아 브라우저에 저장

나중에 Mixamo 복싱 동작(FBX)을 받으면 `boxer.js`의 코드 동작 대신 실제 모션 캡처 동작으로 바꿀 수 있다.
