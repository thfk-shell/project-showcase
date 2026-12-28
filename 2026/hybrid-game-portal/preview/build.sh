#!/usr/bin/env bash
# 미리보기 아티팩트용 폴더 만들기: 실제 포털 파일은 그대로 복사하고,
# Firebase 스크립트 자리에 가짜 창고(fakefb.js + seed.js)와 조작판(bar.js)을 넣는다.
# 사용: bash preview/build.sh <출력 폴더> <Pretendard woff2 경로>
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:?출력 폴더}"; FONT="${2:?PretendardVariable.woff2 경로}"
rm -rf "$OUT"; mkdir -p "$OUT/js" "$OUT/preview" "$OUT/fonts"
cp "$HERE"/js/*.js "$OUT/js/"
cp "$HERE/app.css" "$OUT/app.css"
cp "$HERE/CHANGELOG.md" "$OUT/CHANGELOG.md"
mkdir -p "$OUT/assets"; cp "$HERE"/assets/{qr.png,icon-192.png} "$OUT/assets/" 2>/dev/null || true
cp "$HERE"/preview/{fakefb.js,seed.js,bar.js,bar.css} "$OUT/preview/"
cp "$FONT" "$OUT/fonts/PretendardVariable.woff2"
cat > "$OUT/index.html" <<'HTML'
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>게임 포털 미리보기</title>
<meta name="claude:search" content="동아리 게임 포털을 가짜 데이터로 돌려 보는 미리보기. 관리자·개발자·학생으로 빠르게 바꿔 보고, 홈·랭킹·전광판·운영 화면·관리 화면을 실제와 같은 코드로 확인한다. 가짜 게임 20개와 가짜 방문 기록이 들어 있다.">
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="theme-color" content="#f6f5fb">
<style>@font-face{font-family:"Pretendard Variable";font-weight:45 920;font-style:normal;font-display:swap;src:url("fonts/PretendardVariable.woff2") format("woff2-variations"),url("fonts/PretendardVariable.woff2") format("woff2")}</style>
<link rel="stylesheet" href="app.css">
<link rel="stylesheet" href="preview/bar.css">
<div id="app"><main class="gate" aria-busy="true"><div class="gate-card card"><p>미리보기를 준비하는 중…</p></div></main></div>
<script src="preview/fakefb.js"></script>
<script src="preview/seed.js"></script>
<script src="preview/bar.js"></script>
<script type="module" src="js/main.js"></script>
HTML
echo "만들었어요: $OUT"
