import { useSyncExternalStore } from 'react';

// 모바일(768px 이하) 여부 — global.css 의 모바일 @media 기준과 같음
const QUERY = '(max-width: 768px)';

function subscribe(cb) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

export function isMobile() {
  return typeof window !== 'undefined' && window.matchMedia(QUERY).matches;
}

export default function useMobile() {
  return useSyncExternalStore(subscribe, isMobile, () => false);
}
