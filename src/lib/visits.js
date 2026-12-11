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

// 유입 경로: 세션 첫 페이지는 외부 사이트(document.referrer), 이후는 사이트 안 이전 페이지
let prevPath = null;
function referrer() {
  if (prevPath) return prevPath;
  try {
    const r = document.referrer ? new URL(document.referrer) : null;
    if (!r || r.host === location.host) return '직접 방문';
    return r.host + (r.pathname !== '/' ? r.pathname : '');
  } catch {
    return '';
  }
}

let lastSent = null;
export function recordVisit(path) {
  if (!visitsEnabled || path === lastSent) return;
  lastSent = path;
  const [vid, first] = stored(localStorage, 'sbc-vid');
  const [sid] = stored(sessionStorage, 'sbc-sid');
  // 주의: Apps Script 웹 앱은 매개변수 이름 'sid'·'c'를 예약해 요청을 막으므로 세션 ID는 'ses'로 보낸다
  const params = new URLSearchParams({ mode: 'hit', vid, ses: sid, first: first ? '1' : '0', path, title: document.title, ref: referrer(), ...deviceInfo() });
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
