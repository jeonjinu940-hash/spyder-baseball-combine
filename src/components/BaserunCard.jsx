import { SPRINT_COLUMNS, formatGrip, formatTime } from '../lib/records.js';
import { GRIP_UNIT, RECORD_UNIT } from '../config.js';
import RecordCard from './RecordCard.jsx';

// 선수 상세·나의 기록 공용 기록 카드 3종 (2026-12-21: 베이스러닝 카드 크기·구성으로 통일, 전체 순위 표시)
const t = (v) => ({ value: formatTime(v), unit: RECORD_UNIT, empty: typeof v !== 'number' });

// 55M 직선 스프린트: 5M 구간 · 27M 구간 · 55M 기록 — records = { split5, split27, sprint }
export function SprintCard({ records, rank, count }) {
  return (
    <RecordCard
      id="sprint"
      eyebrow="홈 → 1루 → 외야 (직선 거리 55M)"
      title="55M 직선 스프린트"
      rankLabel="스프린트"
      rank={rank}
      count={count}
      gridClass="split-grid"
      cells={SPRINT_COLUMNS.map((c) => ({ label: c.title, final: c.key === 'sprint', ...t(records?.[c.key]) }))}
    />
  );
}

export function GripCard({ grip, rank, count }) {
  return (
    <RecordCard
      id="grip"
      eyebrow="Grip Strength"
      title="악력"
      rankLabel="악력"
      rank={rank}
      count={count}
      gridClass="grip-grid"
      cells={[{ label: '측정 기록', value: formatGrip(grip), unit: GRIP_UNIT, empty: typeof grip !== 'number', final: true }]}
    />
  );
}

// 55M 베이스러닝: 1루 구간 · 2루 기록
export default function BaserunCard({ base1, base2, rank, count }) {
  return (
    <RecordCard
      id="baserun"
      eyebrow="홈 → 1루 → 2루 (베이스러닝 거리 55M)"
      title="55M 베이스러닝"
      rankLabel="베이스러닝"
      rank={rank}
      count={count}
      gridClass="split-grid base-grid"
      cells={[
        { label: '1루 구간', ...t(base1) },
        { label: '2루 기록', final: true, ...t(base2) },
      ]}
    />
  );
}
