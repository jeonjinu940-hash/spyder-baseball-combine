import { useEffect, useRef, useState } from 'react';

// 모바일 가로 넘김 줄(바로 앞 형제 요소) 아래 위치 점 — PC 에서는 숨김
export default function SwipeDots({ count }) {
  const ref = useRef(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const row = ref.current?.previousElementSibling;
    if (!row) return undefined;
    const onScroll = () => {
      const first = row.children[0];
      if (!first) return;
      const step = first.getBoundingClientRect().width + parseFloat(getComputedStyle(row).columnGap || 0);
      const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
      setActive(atEnd ? count - 1 : Math.min(count - 1, Math.round(row.scrollLeft / step)));
    };
    row.addEventListener('scroll', onScroll, { passive: true });
    return () => row.removeEventListener('scroll', onScroll);
  }, [count]);
  return (
    <div className="swipe-dots" ref={ref} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={i === active ? 'on' : undefined} />
      ))}
    </div>
  );
}
