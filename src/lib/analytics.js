// 사용자 행동 분석: 방문 기록 구글 시트('이벤트 기록') + GA4 + Microsoft Clarity(히트맵·세션 녹화)
// - GA4·Clarity 는 src/config/analytics.json 에 ID 가 있을 때만, 배포 사이트에서만 불러온다 (로컬 미리보기 제외)
// - 개인정보: 선수 이름·온라인몰 아이디·검색어는 어디에도 보내지 않는다. 나의 기록 화면은 Clarity 녹화에서 가린다(data-clarity-mask)
import cfg from '../config/analytics.json';
import { LOCAL, sendEvent } from './visits.js';

const GA4 = /^G-[A-Z0-9]{4,}$/.test((cfg.ga4 || '').trim()) ? cfg.ga4.trim() : '';
const CLARITY = /^[a-z0-9]{6,20}$/i.test((cfg.clarity || '').trim()) ? cfg.clarity.trim() : '';
export const analyticsTools = LOCAL ? [] : [GA4 && 'Google Analytics', CLARITY && 'Microsoft Clarity'].filter(Boolean);

let started = false;
export function initAnalytics() {
  if (started || LOCAL) return;
  started = true;
  if (GA4) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA4}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments); // eslint-disable-line prefer-rest-params
    };
    window.gtag('js', new Date());
    // 페이지뷰는 탭 이동마다 직접 보냄(아래 pageView). 광고 개인화·구글 신호 끔
    window.gtag('config', GA4, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  }
  if (CLARITY) {
    /* Microsoft Clarity 공식 설치 코드 */
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; // eslint-disable-line prefer-rest-params
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY);
  }
  // 체류 시간: 탭이 보이는 동안만 잰다. 다른 탭으로 가거나 창을 닫으면 그때까지 시간을 보냄
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushDwell();
    else since = performance.now();
  });
  window.addEventListener('pagehide', flushDwell);
}

const ga = (...args) => GA4 && !LOCAL && window.gtag && window.gtag(...args);

/* ───── 체류 시간 (페이지별) ───── */
let curPath = null;
let acc = 0;
let since = 0;
function flushDwell() {
  if (!curPath) return;
  if (since) acc += performance.now() - since;
  since = document.visibilityState === 'visible' ? performance.now() : 0;
  const sec = Math.round(acc / 1000);
  acc = 0;
  if (sec >= 1) sendEvent('dwell', curPath, Math.min(sec, 1800)); // 30분 넘는 방치는 30분으로
}

// 탭(경로)이 바뀔 때마다: 이전 페이지 체류 시간 전송 + GA4 페이지뷰
export function pageView(path) {
  flushDwell();
  curPath = path;
  acc = 0;
  since = document.visibilityState === 'visible' ? performance.now() : 0;
  ga('event', 'page_view', { page_path: path, page_location: location.origin + path, page_title: document.title });
  if (CLARITY && !LOCAL && window.clarity) window.clarity('set', 'section', path.split('/')[1] || 'home');
}

/* ───── 행동 이벤트 ───── */
// SHOP 상품 카드 클릭 → 온라인몰 이동
export function trackShopClick(p, category) {
  const label = `${p.name}${p.color ? ` ${p.color}` : ''}`;
  sendEvent('shop_click', p.id, label);
  ga('event', 'select_item', {
    item_list_name: 'SHOP',
    items: [{ item_id: p.id, item_name: p.name, item_variant: p.color || '', item_category: category || '', item_brand: 'SPYDER', price: p.price }],
  });
  ga('event', 'mall_redirect', { item_id: p.id, store: p.store || '' });
}

// 나의 기록 조회 결과 (found / notfound / error) — 이름·아이디는 보내지 않음
export function trackLookup(result) {
  sendEvent('my_lookup', result);
  ga('event', 'my_record_lookup', { result });
}

// AI 분석 리포트 PDF 다운로드 (선수 정보는 보내지 않고 결과만)
export function trackReportPdf(result) {
  sendEvent('report_pdf', result);
  ga('event', 'report_pdf_download', { result });
}

// 선수 검색 (검색어는 선수 이름일 수 있어 보내지 않고 횟수만)
export function trackSearch(where) {
  sendEvent('search', where);
  ga('event', 'search', { search_type: where });
}

// 기록 필터 (지역·학교·포지션·정렬 — 공개 정보)
export function trackFilter(type, value) {
  sendEvent('filter', type, value);
  ga('event', 'filter_record', { record_type: type, filter_value: value });
}
