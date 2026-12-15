import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isMobile } from '../lib/useMobile.js';

// 모바일 전용: 스크롤하면 카드·사진이 아래에서 부드럽게 올라오는 효과 (움직임 줄이기 설정 시 끔)
const SEL = [
  '.qm-box', '.page-banner-wrap', '.stat-row', '.notice', '.event-grid', '.album-grid li',
  '.podium-card', '.rank-list li', '.record-card', '.school-list li', '.shop-grid', '.site-footer .container',
].join(', ');

export default function ScrollReveal() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!isMobile() || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }),
      { rootMargin: '0px 0px -8% 0px' },
    );
    const scan = () => {
      document.querySelectorAll(SEL).forEach((el) => {
        if (el.classList.contains('rv')) return;
        const i = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
        el.classList.add('rv');
        if (el.matches('.album-grid li')) el.classList.add('rv-img');
        el.style.transitionDelay = `${(i % 3) * 90}ms`;
        io.observe(el);
      });
    };
    scan();
    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(scan);
    });
    mo.observe(document.getElementById('main') ?? document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [pathname]);
  return null;
}
