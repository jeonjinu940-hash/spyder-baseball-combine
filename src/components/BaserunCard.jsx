import { formatTime } from '../lib/records.js';
import { RECORD_UNIT } from '../config.js';

// 55M 베이스러닝 기록 카드 (선수 상세·나의 기록 공용)
// 기록 줄 전체 폭(악력 카드 오른쪽 끝까지) · 낮은 높이, 전체 순위는 제목 오른쪽
export default function BaserunCard({ base1, base2, rank, count }) {
  const v1 = typeof base1 === 'number';
  return (
    <section className="glass card glass-hover record-card-detail base-card" aria-labelledby="h-baserun">
      <div className="base-head">
        <div>
          <p className="eyebrow">홈 → 1루 → 2루 (베이스러닝 거리 55M)</p>
          <h2 id="h-baserun" className="card-title">55M 베이스러닝</h2>
        </div>
        {rank ? (
          <p className="base-rank num">
            베이스러닝 전체 <b>{rank}위</b> / {count}명
          </p>
        ) : null}
      </div>
      <div className="trial-grid split-grid base-grid">
        <div>
          <small>1루 구간</small>
          <div className={`v${v1 ? '' : ' empty'}`}>
            {formatTime(base1)}
            {v1 && <span className="u">{RECORD_UNIT}</span>}
          </div>
        </div>
        <div className="final">
          <small>2루 기록</small>
          <div className="v">
            {formatTime(base2)}
            <span className="u">{RECORD_UNIT}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
