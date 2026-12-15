import { formatGrip, formatMeasured, formatTime, formatDate } from '../lib/records.js';
import PerformanceReport from './PerformanceReport.jsx';

// PDF 전용 '분석 리포트 문서' (A4 폭 794px, 흰 바탕). PDF 다운로드를 누를 때만 화면 밖에 잠깐 그려 캡처한다.
// · 표지(선수 정보) → 측정 기록 요약 → AI 분석 01~06 순서로 이어서 배치
// · 2쪽부터 위쪽에 붙는 머리글(.pdf-runhead)은 따로 캡처해 페이지마다 넣는다 (src/lib/reportPdf.js)

const t = (v) => (typeof v === 'number' ? <>{formatTime(v)}<span className="pdf-u">초</span></> : '—');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}. ${String(d.getMonth() + 1).padStart(2, '0')}. ${String(d.getDate()).padStart(2, '0')}.`;
};

function Stat({ label, value, strong }) {
  return (
    <div className={`pdf-stat${strong ? ' strong' : ''}`}>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}

export default function ReportDocument({ r, rootRef, runheadRef }) {
  const rec = r.records;
  const grip = typeof rec.grip === 'number' ? rec.grip : null;
  const base2 = typeof rec.base2 === 'number' ? rec.base2 : null;
  const rep = r.report;
  const who = [r.school, r.grade && `${r.grade}학년`, r.position].filter(Boolean).join(' · ');
  return (
    <div className="pdf-stage" aria-hidden="true">
      <div className="pdf-doc" ref={rootRef} data-pdf-root>
        {/* 표지 */}
        <header className="pdf-cover" data-pdf-block>
          <div className="pdf-cover-top">
            <div className="pdf-brand">
              <img src="/logos/combine-logo-white.png" alt="BASEBALL COMBINE" width="120" height="30" />
              <span className="pdf-brand-div" />
              <img src="/logos/spyder-logo-white.png" alt="SPYDER" width="72" height="13" />
            </div>
            <span className="pdf-cover-date">발행일 {today()}</span>
          </div>
          <p className="pdf-cover-eyebrow">AI PLAYER PERFORMANCE REPORT</p>
          <h1>{r.name}</h1>
          <p className="pdf-cover-who">{who}</p>
          <dl className="pdf-cover-meta">
            {r.measuredAt && (
              <div><dt>측정일</dt><dd>{formatMeasured(r.measuredAt, r.measuredWeekday)}</dd></div>
            )}
            <div><dt>기록 기준일</dt><dd>{formatDate(r.updatedAt)}</dd></div>
            {r.overallRank && <div><dt>55M 전체 순위</dt><dd>{r.overallRank}위 / {r.overallCount}명</dd></div>}
            {r.schoolRank && <div><dt>교내 순위</dt><dd>{r.schoolRank}위{r.schoolCount ? ` / ${r.schoolCount}명` : ''}</dd></div>}
          </dl>
        </header>

        {/* 측정 기록 요약 */}
        <section className="pdf-summary" data-pdf-block>
          <h2 className="pdf-h2">측정 기록 요약</h2>
          <div className="pdf-sum-grid">
            <div className="pdf-sum-card">
              <p className="pdf-sum-title">55M 직선 스프린트 <span>홈 → 1루 → 외야</span></p>
              <div className="pdf-stats">
                <Stat label="5M 구간" value={t(rec.split5)} />
                <Stat label="27M 구간" value={t(rec.split27)} />
                <Stat label="55M 기록" value={t(rec.sprint)} strong />
              </div>
              {r.overallRank && <p className="pdf-sum-rank">55M 전체 {r.overallRank}위 / {r.overallCount}명</p>}
            </div>
            {base2 != null && (
              <div className="pdf-sum-card">
                <p className="pdf-sum-title">55M 베이스러닝 <span>홈 → 1루 → 2루</span></p>
                <div className="pdf-stats">
                  <Stat label="1루 구간" value={t(rec.base1)} />
                  <Stat label="2루 기록" value={t(base2)} strong />
                </div>
                {r.baseRank && <p className="pdf-sum-rank">베이스러닝 전체 {r.baseRank}위 / {r.baseCount}명</p>}
              </div>
            )}
            {grip != null && (
              <div className="pdf-sum-card">
                <p className="pdf-sum-title">악력 <span>Grip Strength</span></p>
                <div className="pdf-stats">
                  <Stat label="측정 기록" value={<>{formatGrip(grip)}<span className="pdf-u">kg</span></>} strong />
                </div>
              </div>
            )}
          </div>
          {rep && (
            <p className="pdf-basis">
              비교 기준: 전체 측정 선수
              {rep.sprint?.population ? ` · 스프린트 ${rep.sprint.population}명` : ''}
              {rep.baserun?.population ? ` · 베이스러닝 ${rep.baserun.population}명` : ''}
              {rep.grip?.population ? ` · 악력 ${rep.grip.population}명` : ''}
              {' '}· 순위·상위 %는 각 종목 측정 선수 기준
            </p>
          )}
        </section>

        <PerformanceReport report={rep} name={r.name} doc />
      </div>

      {/* 2쪽부터 페이지 위에 붙는 머리글 */}
      <div className="pdf-doc pdf-runhead" ref={runheadRef}>
        <span>SPYDER BASEBALL COMBINE · AI PLAYER PERFORMANCE REPORT</span>
        <b>{r.name}<em> · {who}</em></b>
      </div>
    </div>
  );
}
