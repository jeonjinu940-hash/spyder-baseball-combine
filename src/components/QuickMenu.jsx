import { Link } from 'react-router-dom';

// 모바일 홈 첫 화면: 메인 이미지 아래 3×2 바로가기 (PC 에서는 숨김 — global.css 모바일 블록)
const ICONS = {
  rank: <><path d="M3 21V14h6v7M9 21V9h6v12M15 21v-5h6v5" /><path d="M12 3l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 9l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" /></>,
  rec: <><circle cx="12" cy="13.5" r="7.5" /><path d="M12 13.5V9.5M10 2.5h4M12 2.5V6M18.5 6.5l1.5-1.5" /></>,
  my: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="11" r="2.5" /><path d="M5.5 17c.8-2 2-3 3.5-3s2.7 1 3.5 3M14.5 10h4M14.5 13.5h3" /></>,
  ev: <><path d="M12 3l9 9-9 9-9-9z" /><circle cx="12" cy="12" r="2" /></>,
  sch: <><path d="M12 21s-6.5-5.8-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.2 12 21 12 21z" /><circle cx="12" cy="10" r="2.4" /></>,
  shop: <><path d="M5 8h14l-1.2 12.5H6.2z" /><path d="M9 10.5V6.5a3 3 0 0 1 6 0v4" /></>,
};

const ITEMS = [
  { label: '실시간 순위', to: '/rankings', icon: 'rank' },
  { label: '선수 기록', to: '/records', icon: 'rec' },
  { label: '나의 기록', to: '/my', icon: 'my' },
  { label: '측정 종목', to: '/#events', icon: 'ev' },
  { label: '참가 학교', to: '/schools', icon: 'sch' },
  { label: 'SHOP', to: '/shop', icon: 'shop' },
];

export default function QuickMenu() {
  const goEvents = (e) => {
    const el = document.getElementById('events');
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth' });
  };
  return (
    <nav className="qm" aria-label="바로가기">
      <div className="qm-box">
        {ITEMS.map((it) => (
          <Link key={it.label} className="qm-cell" to={it.to} onClick={it.icon === 'ev' ? goEvents : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[it.icon]}</svg>
            {it.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
