# AGENTS.md — SPYDER BASEBALL COMBINE 웹사이트 작업 규칙

이 저장소에서 작업하는 AI 에이전트(Antigravity, Claude Code 등)는 아래 규칙을 따른다.
사용자는 한국어로 요청하며, 답변도 한국어로 한다.

## 프로젝트
- Vite + React 정적 사이트. 요구사항 원문: `SPYDER_BASEBALL_COMBINE_PRD_v3.md`
- 배포: GitHub `main` push → GitHub Action(`.github/workflows/render-deploy.yml`)이 Render Deploy Hook 호출 → https://spyder-baseball-combine.onrender.com
- 로컬 미리보기: `npm run dev` → http://localhost:5173

## 여러 PC에서 작업 (회사 PC·개인 노트북)
- 같은 GitHub 저장소를 여러 PC에서 쓴다. **작업 시작 전 항상 `git pull --rebase`**, 끝나면 바로 push해서 다른 PC와 어긋나지 않게 한다.
- push 충돌이 나면 `git pull --rebase` 후 다시 push. 사용자 파일을 덮어쓰거나 `--force` push 하지 않는다.
- 사용자는 GitHub 사이트에 직접 들어가지 않는다. 커밋·푸시·배포 확인은 에이전트가 한다.
- 프로젝트 폴더는 회사 OneDrive `OneDrive - BrandsUniverse\컴바인 웹사이트` (2026-11-30부터, PC·노트북 공용).
- 운영 자료(기록 엑셀·현장 갤러리 원본)는 GitHub에 없고 **프로젝트 폴더(OneDrive)에 그대로** 둔다.
  다른 위치를 쓰려면 `local.config.json`의 `dataDir`(PC별, git 제외)로 지정 — `scripts/paths.mjs` 참고. 없으면 프로젝트 폴더를 사용.

## 기기 세팅·점검 (사용자가 "이 PC 세팅해줘"/"노트북 세팅해줘"라고 하면)
1. PowerShell에서 `powershell -ExecutionPolicy Bypass -File "$env:OneDriveCommercial\컴바인 웹사이트\scripts\setup-windows.ps1"` 실행.
   OneDrive 로 프로젝트 폴더가 내려와 있어야 한다(저장소를 OneDrive 안에 따로 clone 하지 않는다 — 동기화 충돌).
2. GitHub 로그인 단계에서 터미널에 나오는 **일회용 코드**를 사용자에게 보여주고, 브라우저에서 승인하도록 안내한다 (기기당 1회).
3. 마지막 '확인 필요' 항목(충돌 사본·커밋 안 된 변경·push 안 된 커밋)이 있으면 처리한 뒤 작업을 시작한다.
4. 기기 전환 규칙(작업 시작·끝 체크)은 `CLAUDE.md` 의 '기기 전환' 참고.

## 모든 수정 요청 처리 순서 (필수)
0. `git pull --rebase`로 최신 상태 받기
1. 코드 수정 → `npm run build`로 빌드 성공 확인
2. **PRD 동기화:** `SPYDER_BASEBALL_COMBINE_PRD_v3.md`의 해당 섹션을 고치고, 맨 끝 `## 16. Change Log` 표 **맨 위**에 `| 날짜 | 구분 | 내용 | 관련 섹션 |` 행 추가
3. `git add -A` → `git commit` → `git push`
4. 배포 사이트에 반영됐는지 확인한 뒤, 사용자에게 **확인 링크**와 수정 내용 요약을 보낸다

## 기록 업데이트 ("기록 반영해줘")
- 사용자가 구글 드라이브 `컴바인 자료` 폴더(또는 프로젝트 폴더)에 `(SPYDER) 베이스볼컴바인 기록 (MM.DD).xlsx` 를 넣는다.
- `npm run import` (파일 생략 시 가장 최근 기록 파일 자동 선택) 또는 `npm run import -- "<파일명>"` 로 미리보기·검증 → 문제 없으면 `--confirm` 붙여 반영 → 빌드·커밋·푸시.
- 규칙(스크립트에 구현됨): 학교별 55m 상위 5명만 `players` 공개(동기록 27m→5m), 5m·27m·55m·악력(덕수고~) 저장,
  실시간 순위(`rankings`)는 전체 측정 선수 기준 종목별 TOP 15, 상위 5명 밖 선수는 `playerId: null`(상세 페이지 없음).
  측정일은 `SCHEDULE` 시트의 날짜·요일. 파일명의 `(MM.DD)`가 사이트 "기록 업데이트" 날짜.
- 검증 오류가 있으면 반영하지 말고 몇 행이 왜 틀렸는지 사용자에게 알린다.
- 학교 시트의 순위 표기와 55m 기록 순서가 다르면 55m 기록을 따르고 사용자에게 알린다.
- 악력: '전체 측정표' 악력 칸이 비었거나 0이면 학교 시트의 `악력` 열(이름 일치)로 보충한다(2026-12-14, 성남고·경기상고·서울고·휘문고). import 출력의 '악력 보충'·'악력 불일치'를 사용자에게 알린다.

## 나의 기록 보기 (선수 아이디 파일)
- 자료 폴더에 이름에 `아이디`가 들어간 `.xlsx`/`.csv`(열: 이름·아이디 필수, 학교·학년 권장)가 있으면 `npm run import`가 자동으로 함께 처리한다 (`--ids <파일>`로 지정 가능).
- 전체 측정 선수 개인 기록을 이름+아이디 키로 암호화해 `public/my/`에 생성 (`scripts/my-records.mjs` ↔ `src/lib/myRecords.js` 상수 일치 필수).
- 아이디 파일은 절대 커밋하지 않는다. 반영 결과의 매칭 실패·동명이인 경고는 사용자에게 알린다.
- 아이디 파일이 없으면 기존 `public/my/`를 그대로 둔다.
- 실제 아이디 파일: `(COMBINE) 학교별 온라인몰 할인 쿠폰 증정 명단.xlsx` (파일명의 `쿠폰 증정 명단`으로 자동 인식). 원본은 `OneDrive - BrandsUniverse\AI 자동화\`에 있고 프로젝트 폴더에 복사본을 둔다 — 사용자가 명단을 갱신했다고 하면 원본을 다시 복사한 뒤 반영한다.
- (2026-12-07) 임시 아이디 `임시 아이디 (테스트).csv`는 실제 파일 수령으로 삭제 완료.

## 갤러리 업데이트 ("갤러리 반영해줘")
- 자료 폴더의 `현장 갤러리/<월.일 학교명>/` (예: `10.28 전주고`) 사진 → `npm run gallery` → 빌드·커밋·푸시.
- 이 PC에 원본이 없는 기존 앨범은 자동으로 유지된다. 앨범을 내릴 때만 `npm run gallery -- --remove <앨범ID>`.
- 사진 순서 = 폴더 파일명 순서, 첫 사진(또는 `cover`/`대표`로 시작하는 파일)이 대표 사진.

## 개인정보·보안 (절대 규칙)
- **운영 엑셀(.xlsx)과 `현장 갤러리/` 원본은 절대 커밋하지 않는다.** (SCHEDULE 시트에 감독·코치 연락처 포함) `.gitignore`가 막고 있지만 커밋 전 `git diff --cached --name-only`로 확인.
- 반영 후 `src/data/players.json`에 `010-` 같은 연락처 문자열이 없는지 확인.
- Render Deploy Hook URL은 파일·커밋에 적지 않는다 (GitHub Secret `RENDER_DEPLOY_HOOK_URL`에만 보관).
- 미성년 선수 사진은 공개 동의가 확인된 것만 게시.

## 모바일 (SPYDER_BASEBALL_COMBINE_MOBILE_PRD.md)
- PC와 같은 코드·같은 URL. 모바일 전용 스타일은 `global.css` 끝의 `@media (max-width: 768px)` 블록에만 추가하고 PC 규칙은 건드리지 않는다.
- 화면을 바꾸는 수정은 PC(1400px)와 모바일(360·390·430px) 모두 확인한 뒤 배포한다.
- 모바일 관련 변경은 모바일 PRD의 Change Log에도 기록한다.

## 디자인 규칙 (요약)
- 다크(#080808) + 어두운 레드 그라데이션(`--red-deep: #140507`), 서체는 전부 Pretendard.
- 탭: 홈 · 측정 종목 · 갤러리 · 참가 학교 · 선수 기록 · 실시간 순위 · 나의 기록 보기 · SHOP (밑줄 없음).
- SHOP 상품 변경("상품 추가/빼줘"): `src/data/shop.json` + 이미지 `public/shop/`(640px 이하 jpg). 명세·변경 이력은 `SPYDER_BASEBALL_COMBINE_SHOP_VISITOR_ANALYTICS_PRD.md`.
- 섹션/탭 상단은 레드 그라데이션 배너(가운데 제목 + 한 줄 설명).
- 측정 횟수는 종목별 1인 1회. 기록은 소수점 3자리(초), 악력 1자리(kg). 미측정은 `—`.
