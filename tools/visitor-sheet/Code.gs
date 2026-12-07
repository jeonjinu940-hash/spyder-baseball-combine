/**
 * SPYDER BASEBALL COMBINE — 방문자 기록 (구글 스프레드시트 + Apps Script)
 *
 * 설치: tools/visitor-sheet/README.md 참고
 *  1) 새 구글 스프레드시트 → 확장 프로그램 → Apps Script → 이 코드 전체 붙여넣기 → 저장
 *  2) 배포 → 새 배포 → 유형 '웹 앱' / 실행: 나 / 액세스: 모든 사용자 → 배포
 *  3) 나온 웹 앱 URL(…/exec)을 에이전트에게 전달 → 사이트 src/config/visits.json 에 입력
 *
 * 시트 구성 (처음 방문 기록이 들어올 때 자동 생성)
 *  · 방문 기록 : 페이지를 열 때마다 한 줄 (실시간)
 *  · 일별 요약 : 날짜별 방문자 수(고유) · 페이지뷰
 *  · _고유     : 날짜별 고유 방문자 판별용 (숨김, 수정하지 마세요)
 *
 * 수집 항목: 익명 방문자 ID(브라우저에 저장된 임의 값), 페이지, 유입 경로, 기기·브라우저·OS, 화면 크기, 언어.
 * 이름·연락처·IP 주소·나의 기록 조회 입력값은 수집하지 않습니다.
 */

var TZ = 'Asia/Seoul';
var LOG = '방문 기록';
var DAILY = '일별 요약';
var UNIQ = '_고유';
var LOG_HEAD = ['시간', '날짜', '방문자 ID', '세션 ID', '신규 방문자', '페이지', '페이지 제목', '유입 경로', '기기', '브라우저', 'OS', '화면', '언어'];

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    out = p.mode === 'hit' ? hit_(p) : { today: todayCount_() };
  } catch (err) {
    out = { error: String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function hit_(p) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var now = new Date();
    var date = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
    var time = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm:ss');
    var vid = s_(p.vid, 40);

    // 오늘 처음 온 방문자인지 (_고유 시트에 '날짜|방문자ID' 기록)
    var uniq = sheet_(ss, UNIQ, ['키'], true);
    var key = date + '|' + vid;
    var isNewToday = vid && !uniq.getRange('A:A').createTextFinder(key).matchEntireCell(true).findNext();
    if (isNewToday) uniq.appendRow([key]);

    var log = sheet_(ss, LOG, LOG_HEAD, false);
    log.appendRow([
      time, date, vid, s_(p.ses || p.sid, 40), // 사이트는 'ses'로 보냄 ('sid'는 구글 예약어라 요청이 막힘) p.first === '1' ? 'Y' : '',
      s_(p.path, 200), s_(p.title, 120), s_(p.ref, 200),
      s_(p.device, 20), s_(p.browser, 40), s_(p.os, 40), s_(p.screen, 20), s_(p.lang, 20),
    ]);

    // 일별 요약 갱신
    var daily = sheet_(ss, DAILY, ['날짜', '방문자 수', '페이지뷰'], false);
    var found = daily.getRange('A:A').createTextFinder(date).matchEntireCell(true).findNext();
    var row;
    if (found) {
      row = found.getRow();
    } else {
      daily.insertRowAfter(1); // 최신 날짜가 맨 위
      row = 2;
      daily.getRange(row, 1, 1, 3).setValues([[date, 0, 0]]);
      daily.getRange(row, 1).setNumberFormat('@');
    }
    var vals = daily.getRange(row, 2, 1, 2).getValues()[0];
    var visitors = Number(vals[0]) + (isNewToday ? 1 : 0);
    daily.getRange(row, 2, 1, 2).setValues([[visitors, Number(vals[1]) + 1]]);
    return { today: visitors };
  } finally {
    lock.releaseLock();
  }
}

function todayCount_() {
  var daily = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DAILY);
  if (!daily) return 0;
  var date = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var found = daily.getRange('A:A').createTextFinder(date).matchEntireCell(true).findNext();
  return found ? Number(daily.getRange(found.getRow(), 2).getValue()) : 0;
}

function sheet_(ss, name, head, hidden) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(head);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#140507').setFontColor('#ffffff');
    // 시간·날짜 칸은 글자 그대로 (구글이 날짜로 바꿔 검색이 안 되는 것 방지). 숫자 칸은 그대로 숫자
    sh.getRange(name === LOG ? 'A:B' : 'A:A').setNumberFormat('@');
    if (hidden) sh.hideSheet();
  }
  return sh;
}

// 입력값 길이 제한 + 수식으로 해석되지 않게 처리
function s_(v, max) {
  var t = String(v == null ? '' : v).slice(0, max);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

// 설치용: Apps Script 편집기에서 이 함수를 한 번 실행하면 권한 승인 + 시트 3개가 만들어집니다 (방문 수에는 포함되지 않음)
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  sheet_(ss, LOG, LOG_HEAD, false);
  sheet_(ss, DAILY, ['날짜', '방문자 수', '페이지뷰'], false);
  sheet_(ss, UNIQ, ['키'], true);
  var first = ss.getSheets()[0];
  if (first.getName() !== LOG && first.getLastRow() === 0 && ss.getSheets().length > 3) ss.deleteSheet(first); // 빈 '시트1' 정리
}
