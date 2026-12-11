// 방문자 기록 → 구글 스프레드시트(Apps Script 웹 앱), 응답으로 오늘 방문자 수(TODAY)를 받는다.
// 수집: 익명 방문자 ID(브라우저 임의 값)·페이지·유입 경로·기기/브라우저/OS·화면·언어. 이름·아이디 입력값·IP는 보내지 않음.
// 설치·관리자 시트: tools/visitor-sheet/README.md
import { useSyncExternalStore } from 'react';
import config from '../config/visits.json';

const ENDPOINT = (config.endpoint || '').trim();
export const LOCAL = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
export const visitsEnabled = Boolean(ENDPOINT) && !LOCAL;

let today = null;
const listeners = new Set();
const setToday = (n) => {
  today = n;
  listeners.forEach((l) => l());
};
export function useToday() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => today,
  );
}

function randomId() {
  return (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 20);
}
function stored(storage, key) {
  try {
    let v = storage.getItem(key);
    const isNew = !v;
    if (isNew) storage.setItem(key, (v = randomId()));
    return [v, isNew];
  } catch {
    return [randomId(), true]; // 저장 불가(사생활 보호 모드 등)
  }
}

function deviceInfo() {
  const ua = navigator.userAgent;
  const device = /iPad|Tablet/i.test(ua) ? '태블릿' : /Mobi|Android|iPhone/i.test(ua) ? '모바일' : 'PC';
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '기타';
  const browser = /KAKAOTALK/i.test(ua) ? '카카오톡' : /NAVER\(inapp/i.test(ua) ? '네이버앱' : /Instagram/i.test(ua) ? '인스타그램' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Edg\//.test(ua) ? 'Edge' : /Whale/.test(ua) ? '웨일' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : '기타';
  return { device, os, browser, screen: `${screen.width}x${screen.height}`, lang: navigator.language || '' };
}

// 유입 경로: 세션 첫 페이지는 어디서 왔는지(아래 순서로 판단), 이후는 사이트 안 이전 페이지
//  1) 배포 링크의 ?utm_source=instagram&utm_medium=story  (인스타 등 앱은 이전 주소를 안 넘겨줘서 이 표시가 가장 정확)
//  2) 앱 안 브라우저(인스타그램·카카오톡·네이버앱·페이스북·스레드)
//  3) 이전 사이트 주소(document.referrer) → 검색·SNS 이름
//  4) 모두 없으면 '주소 입력·북마크'
const SOURCE = { instagram: '인스타그램', insta: '인스타그램', ig: '인스타그램', kakao: '카카오톡', kakaotalk: '카카오톡', naver: '네이버', google: '구글', daum: '다음', facebook: '페이스북', fb: '페이스북', youtube: '유튜브', threads: '스레드', band: '밴드', blog: '블로그', sms: '문자', qr: 'QR코드', email: '이메일' };
const MEDIUM = { bio: '프로필 링크', profile: '프로필 링크', story: '스토리', post: '게시물', feed: '게시물', reels: '릴스', dm: 'DM', ad: '광고', ads: '광고', paid: '광고' };
const HOSTS = [[/instagram\.com$/, '인스타그램'], [/threads\.(net|com)$/, '스레드'], [/facebook\.com$|fb\.me$/, '페이스북'], [/kakao\.com$|kakaocdn/, '카카오톡'], [/search\.naver\.com$/, '네이버 검색'], [/naver\.com$|naver\.me$/, '네이버'], [/google\./, '구글 검색'], [/daum\.net$/, '다음 검색'], [/youtube\.com$|youtu\.be$/, '유튜브'], [/band\.us$/, '밴드'], [/^t\.co$|(^|\.)x\.com$|twitter\.com$/, 'X(트위터)'], [/spyder\.co\.kr$/, '스파이더 온라인몰']];
function firstSource() {
  const q = new URLSearchParams(location.search);
  const src = (q.get('utm_source') || q.get('from') || '').trim().toLowerCase();
  if (src) {
    const med = (q.get('utm_medium') || '').trim().toLowerCase();
    const name = SOURCE[src] || src;
    return med ? `${name} · ${MEDIUM[med] || med}` : name;
  }
  const ua = navigator.userAgent;
  if (/Instagram/i.test(ua)) return '인스타그램';
  if (/Barcelona/i.test(ua)) return '스레드';
  if (/KAKAOTALK/i.test(ua)) return '카카오톡';
  if (/FBAN|FBAV/i.test(ua)) return '페이스북';
  if (/NAVER\(inapp/i.test(ua)) return '네이버앱';
  try {
    const r = document.referrer ? new URL(document.referrer) : null;
    if (!r || r.host === location.host) return '주소 입력·북마크';
    const h = r.hostname.replace(/^(www|m|l|lm)\./, '');
    const hit = HOSTS.find(([re]) => re.test(h));
    return hit ? hit[1] : h;
  } catch {
    return '주소 입력·북마크';
  }
}
// 같은 세션에서 새로고침·새 탭으로 다시 열면 유입으로 또 세지 않도록 사이트 안 이동('/…')으로 기록
let prevPath = null;
function referrer(path) {
  if (prevPath) return prevPath;
  try {
    if (sessionStorage.getItem('sbc-src')) return path;
    sessionStorage.setItem('sbc-src', '1');
  } catch {
    /* 저장 불가면 매번 첫 페이지로 판단 */
  }
  return firstSource();
}

let lastSent = null;
export function recordVisit(path) {
  if (!visitsEnabled || path === lastSent) return;
  lastSent = path;
  const [vid, first] = stored(localStorage, 'sbc-vid');
  const [sid] = stored(sessionStorage, 'sbc-sid');
  // 주의: Apps Script 웹 앱은 매개변수 이름 'sid'·'c'를 예약해 요청을 막으므로 세션 ID는 'ses'로 보낸다
  const params = new URLSearchParams({ mode: 'hit', vid, ses: sid, first: first ? '1' : '0', path, title: document.title, ref: referrer(path),...deviceInfo() });
  prevPath = path;
  fetch(`${ENDPOINT}?${params}`, { method: 'GET', redirect: 'follow' })
    .then((r) => r.json())
    .then((d) => typeof d.today === 'number' && setToday(d.today))
    .catch(() => {});
}

// 행동 기록 → 같은 시트의 '이벤트 기록' (SHOP 상품 클릭·체류 시간·나의 기록 조회 결과·검색·필터)
// keepalive: 새 창 이동·페이지 닫기 직전에도 요청이 끝까지 전송되게. 응답은 기다리지 않음 (실패해도 화면 동작에 영향 없음)
export function sendEvent(ev, tg = '', val = '') {
  if (!visitsEnabled) return;
  const [vid] = stored(localStorage, 'sbc-vid');
  const [sid] = stored(sessionStorage, 'sbc-sid');
  const params = new URLSearchParams({ mode: 'ev', vid, ses: sid, ev, tg: String(tg).slice(0, 120), val: String(val).slice(0, 120), path: location.pathname, device: deviceInfo().device });
  try {
    fetch(`${ENDPOINT}?${params}`, { method: 'GET', mode: 'no-cors', keepalive: true }).catch(() => {});
  } catch {
    /* 무시 */
  }
}
