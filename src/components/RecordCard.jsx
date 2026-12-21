// 기록 카드 공용 틀 (선수 상세·나의 기록) — 2026-12-21: 스프린트·악력·베이스러닝 모두 같은 크기·구성
// 머리: 경로(eyebrow) + 제목, 오른쪽(모바일은 제목 아래)에 '○○ 전체 n위 / N명'
// cells: [{ label, value(표시 문자열), unit, empty, final }]
export default function RecordCard({ id, eyebrow, title, rankLabel, rank, count, cells, gridClass = '' }) {
  return (
    <section className={`glass card glass-hover record-card-detail rec-card rec-${id}`} aria-labelledby={`h-${id}`}>
      <div className="rec-head">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2 id={`h-${id}`} className="card-title">{title}</h2>
        </div>
        {rank ? (
          <p className="rec-rank num">
            {rankLabel} 전체 <b>{rank}위</b>
            {count ? ` / ${count}명` : ''}
          </p>
        ) : null}
      </div>
      <div className={`trial-grid ${gridClass}`}>
        {cells.map((c) => (
          <div key={c.label} className={c.final ? 'final' : undefined}>
            <small>{c.label}</small>
            <div className={`v${c.empty ? ' empty' : ''}`}>
              {c.value}
              {!c.empty && <span className="u">{c.unit}</span>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
