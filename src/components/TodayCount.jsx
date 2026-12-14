import { useToday } from '../lib/visits.js';

// 오늘 방문자 수 (TODAY) — 헤더 우측 상단. 방문 기록 시트 응답이 오기 전·연결 전(로컬 미리보기 포함)에는 표시하지 않음
export default function TodayCount() {
  const today = useToday();
  if (today == null) return null;
  return (
    <span className="today-count" aria-label={`오늘 방문자 ${today}명`}>
      <b>TODAY</b>
      <span className="num">{today.toLocaleString('ko-KR')}</span>
    </span>
  );
}
