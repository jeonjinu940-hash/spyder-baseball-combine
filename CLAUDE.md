# SPYDER BASEBALL COMBINE 웹사이트 — Claude Code 안내

새 채팅(새 Claude 계정 포함)에서도 아래 문서로 맥락을 이어간다. **항상 한국어로 답한다.**

- 작업 규칙 전체(배포·기록 반영·갤러리·나의 기록·개인정보·모바일·디자인): 아래 AGENTS.md (자동으로 불러옴)
- **지금까지의 모든 수정 요청 이력**: `SPYDER_BASEBALL_COMBINE_PRD_v3.md` 의 `## 16. Change Log` (최신이 위).
  모바일은 `SPYDER_BASEBALL_COMBINE_MOBILE_PRD.md` 의 Change Log. 화면 수정 요청을 받으면 관련 PRD 섹션과 Change Log 를 먼저 읽고 맥락을 맞춘다.

@AGENTS.md

## 사용자와 일하는 방식
- 사용자: SPYDER Korea 스포츠마케팅팀 실무자(개발자 아님). GitHub 사이트에 직접 들어가지 않는다 — 커밋·푸시·배포 확인은 에이전트가 한다.
- 수정 요청은 화면 캡처를 붙여 "1번째 이미지 …" 식으로 준다. 간격·정렬·문구 디테일에 민감하다("도형과 텍스트가 맞닿지 않게" 등 재발 방지까지 신경 쓸 것).
- **작업이 끝날 때마다** 실제로 확인할 수 있는 링크(배포 사이트, 필요하면 로컬 미리보기)와 수정 요약을 보낸다. (2026-10-26 사용자 규칙)
- **모든 수정 요청은 PRD 에 즉시 반영**하고 Change Log 맨 위에 한 줄 추가한다. (2026-10-26 사용자 규칙)
- 한 번 정한 규칙은 다시 말하지 않아도 계속 적용한다 (예: 실제 아이디 파일을 받으면 임시 아이디는 묻지 않고 삭제).
- 디자인 톤: 다크 + 어두운 레드 그라데이션, Pretendard, Glassmorphism(hover 시 옆 카드로 비치지 않게), 탭 밑줄 없음.

## 위치 · 여러 기기 (2026-11-30 기준 — AGENTS.md 의 구글 드라이브 안내보다 우선)
- 프로젝트 폴더: `C:\Users\jwjeon\OneDrive - BrandsUniverse\컴바인 웹사이트` (회사 OneDrive, 바탕화면 원본은 삭제됨).
  PC(회사)·노트북 모두 OneDrive 로 같은 폴더를 쓴다 — 노트북에서 GitHub 로 따로 받지 않는다.
- 운영 자료(기록 엑셀, `현장 갤러리/` 원본, 로고 원본, 아이디 파일)는 **이 프로젝트 폴더에 그대로** 둔다(`local.config.json` 없음 → 프로젝트 루트 사용). git 에는 올라가지 않고 OneDrive 로만 공유.
- 그래도 GitHub 이 배포 기준이므로 작업 전 `git pull --rebase`, 작업 후 push 는 그대로 지킨다. 두 기기에서 동시에 같은 파일을 고치지 않는다.
- 도구 경로(새 셸 PATH 에 없을 수 있음): `%LOCALAPPDATA%\Programs\node`, `…\Programs\git\cmd`, `…\Programs\gh\bin` 을 `$env:Path` 앞에 추가.
- 2026-11-30 Claude 계정 변경. GitHub 계정(`jeonjinu940-hash`)·Render 배포는 그대로.

## 기기 전환 (회사 PC ↔ 노트북, 2026-12-11 사용자 요청: 주말 노트북 작업이 평일 PC에 그대로 이어지게)
- **이 파일이 기기 간 인수인계 노트다.** Claude 대화 기록·자동 메모리(`~/.claude/…/memory`)는 기기마다 따로라 다른 기기로 넘어가지 않는다.
  → 작업이 끝날 때마다 아래 '현재 상태'를 최신으로 고치고 PRD Change Log 에 남긴다(진행 중인 일·사용자에게 받을 것 포함).
- **새 기기·오랜만에 켠 기기:** 사용자가 "이 PC 세팅해줘"/"노트북 세팅해줘"라고 하면 `scripts/setup-windows.ps1` 실행
  (도구 설치, GitHub 로그인 — 일회용 코드는 사용자에게 보여주고 브라우저 승인 안내, OneDrive '항상 이 기기에 유지', 충돌 사본·미커밋 변경 점검, pull·빌드). 여러 번 실행해도 안전.
- **작업 시작:** OneDrive 동기화가 끝났는지(사용자에게 작업 표시줄 구름 아이콘 '최신 상태' 확인) → `git status`(다른 기기의 미커밋 변경이 보이면 내용 확인 후 커밋) → `git pull --rebase`.
- **작업 끝(기기를 덮기 전):** 커밋·push 까지 반드시 끝낸다. 사용자에게 "OneDrive 동기화 완료 후 덮으세요"라고 알린다.
- 두 기기를 동시에 켜 두고 같은 파일을 고치지 않는다. OneDrive 충돌 사본(`이름-LAPTOP-xxxx.확장자`, `이름 (1).확장자`)이 보이면 지우기 전에 내용 비교 후 합친다.
- `.git/config`(저장소 설정)는 OneDrive 로 두 기기가 같이 쓴다 — 기기별 설정은 `git config --global` 에만.
- 방문자 시트 `STATS_KEY` 는 `AI 자동화\combine\visitors-config.js`(OneDrive 동기화)에서 읽는다 — 두 기기 모두 같은 키.

## 현재 상태 · 남은 일
- 사이트: https://spyder-baseball-combine.onrender.com (GitHub `jeonjinu940-hash/spyder-baseball-combine`, `main` push → 자동 배포)
- 최근 반영 기록 파일: `(SPYDER) 베이스볼컴바인 기록 (12.22).xlsx` (2026-12-22 반영, 사용자가 '최종 업데이트'라고 함 — 측정 492명). 사용자는 날짜별 새 엑셀을 넣고 "기록 반영해줘"라고 요청한다.
  기록 엑셀 원본은 `AI 자동화` 폴더에서도 수정된다(워크스페이스 컴바인 탭이 사용) — 사용자가 거기서 고치고 파일명 날짜를 바꾸기도 하므로, 반영 요청 시 `AI 자동화` 폴더의 최신 기록 엑셀과 프로젝트 폴더 사본을 비교해 최신본을 복사해 쓴다.
- 참가 학교 21개. 마산용마고는 참가 학교·지도·선수 기록에서 빼고 실시간 순위·나의 기록에만 악력 반영(`schools.json` `rankOnly`·`gripOnly`).
- 방문자 수(TODAY)·관리자 방문 기록 시트: 연결 완료(2026-12-07). 시트 https://docs.google.com/spreadsheets/d/1BV6TRMhG8HMMdYrTxk2vImvidMKIQd1C-aVkOOE7wVA , 웹 앱 URL 은 `src/config/visits.json`. Apps Script 매개변수 `sid`·`c` 는 구글 예약어(요청 막힘).- SHOP 탭(2026-12-10): 패딩 3·야구화 2. 기획서 `SPYDER_BASEBALL_COMBINE_SHOP_VISITOR_ANALYTICS_PRD.md` 의 나머지(전용 할인 혜택, 관리자 상품 관리)는 미구현 — 쿠폰 정보 필요.
- 방문자 분석(2026-12-11): 대시보드는 AI 워크스페이스 `combine/visitors.js`(04 Visitors). 시트 `이벤트 기록`으로 상품 클릭·체류 시간·조회·검색·필터 수집. GA4(`G-14QRMR8W8Y`)·Clarity(`zr68ac7ksw`) 연결 완료(2026-12-11, `src/config/analytics.json`). 시트에 새 `Code.gs`(STATS_KEY 넣은 사본) 배포 완료(2026-12-11, 버전 5) — Code.gs 를 고치면 키를 넣은 사본을 클립보드로 주고 사용자가 '배포 관리 → ✏️ → 새 버전'으로 재배포(사용자가 중간에 다른 걸 복사하면 클립보드가 지워지니 주의). 시트의 기존 날짜 칸은 날짜 형식이라 `dt_()`로 맞춰 읽음. 12-11 이전 기록은 세션 ID 없음.
- 포지션: `야수`만 적힌 선수는 학교 시트 세부 포지션, `외야수 / 투수` 같은 복수 표기는 앞 포지션만 (import 스크립트 자동).
- 나의 기록 보기: 실제 아이디 파일 `(COMBINE) 학교별 온라인몰 할인 쿠폰 증정 명단.xlsx` 반영(2026-12-07, 50명 연결). 아직 5개 학교 시트만 있음 — 다른 학교 명단이 추가되면 원본(`AI 자동화` 폴더)을 다시 복사해 반영.
- AI 분석 리포트(2026-12-14): 나의 기록 보기 MY RECORD 아래. `scripts/performance-report.mjs`가 기록 반영 때 전체 측정 선수분을 계산해 암호화 파일에 넣음(통계 규칙 기반 문장, 외부 AI 없음). 베이스러닝(1루·2루, 228명) 분석·카드와 PDF 다운로드 포함 — 베이스러닝은 2026-12-17부터 실시간 순위(27M·5M 보드 대신)·선수 상세에도 공개(카드 `src/components/BaserunCard.jsx` 공용, 선수 기록 목록에는 없음). 2026-12-21부터 스프린트·악력 카드도 같은 틀(`RecordCard.jsx`)·전체 순위 표시. 명세 `SPYDER_BASEBALL_COMBINE_AI_PERFORMANCE_REPORT_PRD.md`.
- PRD Change Log 의 "확인 필요" 항목(북일고·광주일고 지역 구분 등)은 운영팀 확인 대기.
- 측정 방법 애니메이션은 시안으로 유지 중(사용자가 "보고 별로면 뺄게"라고 했던 것).
- 모바일 개편(2026-12-15): 두산식 스크롤 효과·갤러리 + 인천식 홈 바로가기, 선수 기록 선택 카드 등 — 모바일 PRD 5.0 표가 기준. 모바일 화면 수정 요청은 먼저 시안(로컬 비교 페이지·캡처를 사용자 화면에 바로 띄움)을 보여주고 "적용"하면 반영하는 흐름을 사용자가 선호.
