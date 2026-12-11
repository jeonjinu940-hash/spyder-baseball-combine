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
 *  · 이벤트 기록 : SHOP 상품 클릭 · 페이지 체류 시간 · 나의 기록 조회 결과 · 선수 검색(검색어 제외) · 기록 필터
 *
 * 수집 항목: 익명 방문자 ID(브라우저에 저장된 임의 값), 페이지, 유입 경로, 기기·브라우저·OS, 화면 크기, 언어.
 * 이름·연락처·IP 주소·나의 기록 조회 입력값은 수집하지 않습니다.
 */

var TZ = 'Asia/Seoul';
var LOG = '방문 기록';
var DAILY = '일별 요약';
var UNIQ = '_고유';
var LOG_HEAD = ['시간', '날짜', '방문자 ID', '세션 ID', '신규 방문자', '페이지', '페이지 제목', '유입 경로', '기기', '브라우저', 'OS', '화면', '언어'];
// 행동 기록: SHOP 상품 클릭(shop_click)·페이지 체류 시간(dwell, 초)·나의 기록 조회 결과(my_lookup)·선수 검색(search, 검색어는 저장 안 함)·기록 필터(filter)
var EVT = '이벤트 기록';
var EVT_HEAD = ['시간', '날짜', '방문자 ID', '세션 ID', '이벤트', '대상', '값', '페이지', '기기'];

// 관리자 대시보드(AI 워크스페이스 → BASEBALL COMBINE → Visitor Analytics)용 집계 조회 키.
// 저장소에는 비워 두고, 에이전트가 시트에 붙여넣을 사본에만 실제 키를 넣는다. 비어 있으면 집계 조회를 막는다.
var STATS_KEY = '';

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    if (p.mode === 'hit') out = hit_(p);
    else if (p.mode === 'ev') out = event_(p);
    else if (p.mode === 'stats') out = STATS_KEY && p.key === STATS_KEY ? stats_(Number(p.days) || 30) : { error: 'unauthorized' };
    else out = { today: todayCount_() };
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
    // 세션 ID: 사이트는 'ses'로 보냄 ('sid'는 구글 예약어라 요청이 막힘)
    log.appendRow([
      time, date, vid, s_(p.ses || p.sid, 40), p.first === '1' ? 'Y' : '',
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

var EVENTS = { shop_click: 1, dwell: 1, my_lookup: 1, search: 1, filter: 1 };
function event_(p) {
  var ev = String(p.ev || '');
  if (!EVENTS[ev]) return { ok: false };
  var now = new Date();
  var sh = sheet_(SpreadsheetApp.getActiveSpreadsheet(), EVT, EVT_HEAD, false);
  sh.appendRow([
    Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm:ss'), Utilities.formatDate(now, TZ, 'yyyy-MM-dd'),
    s_(p.vid, 40), s_(p.ses, 40), ev, s_(p.tg, 120), s_(p.val, 120), s_(p.path, 200), s_(p.device, 20),
  ]);
  return { ok: true };
}

// 최근 N일 집계 (방문자 ID 등 개별 기록은 내보내지 않고 숫자만)
function stats_(days) {
  days = Math.max(1, Math.min(365, days));
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var log = ss.getSheetByName(LOG);
  var now = new Date();
  var today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  var dates = [];
  for (var i = days - 1; i >= 0; i--) dates.push(Utilities.formatDate(new Date(now.getTime() - i * 86400000), TZ, 'yyyy-MM-dd'));
  var since = dates[0];
  // 같은 길이의 이전 기간 (증감 비교용)
  var prevSince = Utilities.formatDate(new Date(now.getTime() - (2 * days - 1) * 86400000), TZ, 'yyyy-MM-dd');

  var rows = log && log.getLastRow() > 1 ? log.getRange(2, 1, log.getLastRow() - 1, LOG_HEAD.length).getValues() : [];
  var daily = {};
  dates.forEach(function (d) { daily[d] = { v: {}, pv: 0 }; });
  var vis = {}, newVis = {}, sess = {}, pv = 0, prevVis = {}, prevPv = 0;
  var pages = {}, refs = {}, dev = {}, br = {}, os = {}, hours = {}, landing = {}, shopVis = {}, shopPv = 0, recent = [];
  var count = function (m, k, vid) { if (!k) k = '(알 수 없음)'; (m[k] = m[k] || { pv: 0, v: {} }).pv++; if (vid) m[k].v[vid] = 1; };

  rows.forEach(function (r) {
    r[0] = dt_(r[0], 'yyyy-MM-dd HH:mm:ss'); r[1] = dt_(r[1], 'yyyy-MM-dd');
    var date = r[1], vid = String(r[2]), sid = String(r[3]), first = r[4] === 'Y';
    var path = String(r[5]), ref = String(r[7]);
    if (date >= prevSince && date < since) { prevPv++; if (vid) prevVis[vid] = 1; return; }
    if (date < since || date > today) return;
    pv++;
    if (vid) vis[vid] = 1;
    if (first && vid) newVis[vid] = 1;
    if (sid) sess[sid] = 1;
    if (daily[date]) { daily[date].pv++; if (vid) daily[date].v[vid] = 1; }
    count(pages, path.split('?')[0] || '/', vid);
    count(dev, String(r[8]), vid);
    count(br, String(r[9]), vid);
    count(os, String(r[10]), vid);
    var hh = String(r[0]).slice(11, 13);
    if (hh) hours[hh] = (hours[hh] || 0) + 1;
    // 유입 경로: '/'로 시작하면 사이트 안 이동, 그 외(직접 방문·외부 사이트)는 세션 첫 페이지
    if (ref.charAt(0) !== '/') { count(refs, ref || '직접 방문', vid); count(landing, path.split('?')[0] || '/', vid); }
    if (path.indexOf('/shop') === 0) { shopPv++; if (vid) shopVis[vid] = 1; }
    recent.push([String(r[0]), path, String(r[8]), String(r[9]), ref]);
  });

  var top = function (m, n) {
    return Object.keys(m).map(function (k) { return { k: k, pv: m[k].pv, v: Object.keys(m[k].v).length }; })
      .sort(function (a, b) { return b.pv - a.pv; }).slice(0, n || 20);
  };
  var nVis = Object.keys(vis).length, nNew = Object.keys(newVis).length;

  // 행동 기록 (이벤트 기록 시트)
  var evs = ss.getSheetByName(EVT);
  var erows = evs && evs.getLastRow() > 1 ? evs.getRange(2, 1, evs.getLastRow() - 1, EVT_HEAD.length).getValues() : [];
  var prod = {}, clicks = 0, clickers = {}, prevClicks = 0, dwell = {}, dwellSec = 0, dwellSess = {};
  var lookups = {}, searches = 0, searchVis = {}, filters = {};
  erows.forEach(function (r) {
    r[1] = dt_(r[1], 'yyyy-MM-dd');
    var date = r[1], vid = String(r[2]), sid = String(r[3]), ev = String(r[4]), tg = String(r[5]), val = String(r[6]);
    if (date >= prevSince && date < since) { if (ev === 'shop_click') prevClicks++; return; }
    if (date < since || date > today) return;
    if (ev === 'shop_click') {
      clicks++; if (vid) clickers[vid] = 1;
      var x = (prod[tg] = prod[tg] || { id: tg, label: val, clicks: 0, v: {} });
      x.clicks++; if (vid) x.v[vid] = 1; if (val) x.label = val;
    } else if (ev === 'dwell') {
      var sec = Math.max(0, Math.min(1800, Number(val) || 0));
      var pth = tg.split('?')[0] || '/';
      dwell[pth] = (dwell[pth] || 0) + sec; dwellSec += sec; if (sid) dwellSess[sid] = 1;
    } else if (ev === 'my_lookup') {
      lookups[tg] = (lookups[tg] || 0) + 1;
    } else if (ev === 'search') {
      searches++; if (vid) searchVis[vid] = 1;
    } else if (ev === 'filter') {
      var fk = tg + '|' + val; filters[fk] = (filters[fk] || 0) + 1;
    }
  });
  var nDwellSess = Object.keys(dwellSess).length;
  var events = {
    firstDate: erows.length ? String(erows[0][1]) : null,
    shopClicks: clicks, shopClickers: Object.keys(clickers).length, prevShopClicks: prevClicks,
    products: Object.keys(prod).map(function (k) { return { id: k, label: prod[k].label, clicks: prod[k].clicks, v: Object.keys(prod[k].v).length }; })
      .sort(function (a, b) { return b.clicks - a.clicks; }),
    dwellSeconds: dwellSec, dwellSessions: nDwellSess, avgSession: nDwellSess ? Math.round(dwellSec / nDwellSess) : 0,
    // 페이지별 평균 체류 = 그 페이지 체류 합계 ÷ 그 페이지 페이지뷰
    dwellPages: Object.keys(dwell).map(function (k) { return { k: k, sec: dwell[k], pv: pages[k] ? pages[k].pv : 0 }; })
      .sort(function (a, b) { return b.sec - a.sec; }).slice(0, 40),
    lookups: lookups, searches: searches, searchVisitors: Object.keys(searchVis).length,
    filters: Object.keys(filters).map(function (k) { var s = k.split('|'); return { type: s[0], value: s[1], n: filters[k] }; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 15),
  };
  return {
    ok: true,
    generatedAt: Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm:ss'),
    days: days,
    since: since,
    totals: {
      visitors: nVis, pageviews: pv, sessions: Object.keys(sess).length, newVisitors: nNew, returning: Math.max(0, nVis - nNew),
      shopVisitors: Object.keys(shopVis).length, shopPageviews: shopPv,
      prevVisitors: Object.keys(prevVis).length, prevPageviews: prevPv, firstLogDate: rows.length ? String(rows[0][1]) : null,
    },
    daily: dates.map(function (d) { return { date: d, visitors: Object.keys(daily[d].v).length, pageviews: daily[d].pv }; }),
    pages: top(pages, 30), referrers: top(refs, 15), landing: top(landing, 10),
    devices: top(dev, 5), browsers: top(br, 10), os: top(os, 8),
    hours: hours,
    recent: recent.slice(-30).reverse().map(function (x) { return { time: x[0], path: x[1], device: x[2], browser: x[3], ref: x[4] }; }),
    events: events,
  };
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
    sh.getRange(name === LOG || name === EVT ? 'A:B' : 'A:A').setNumberFormat('@');
    if (hidden) sh.hideSheet();
  }
  return sh;
}

// 시트가 날짜·시간 칸을 날짜 형식으로 바꿔 둔 경우(초기 기록)도 'yyyy-MM-dd' 글자로 맞춤
function dt_(v, fmt) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, fmt);
  return String(v == null ? '' : v);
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
  sheet_(ss, EVT, EVT_HEAD, false);
  var first = ss.getSheets()[0];
  if (first.getName() !== LOG && first.getLastRow() === 0 && ss.getSheets().length > 3) ss.deleteSheet(first); // 빈 '시트1' 정리
}
