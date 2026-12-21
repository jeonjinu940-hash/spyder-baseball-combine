// AI PLAYER PERFORMANCE REPORT — 나의 기록 보기 아래 (명세: SPYDER_BASEBALL_COMBINE_AI_PERFORMANCE_REPORT_PRD.md)
// 통계·문장은 기록 반영(npm run import) 때 scripts/performance-report.mjs 가 만들어 본인 암호화 파일에 넣는다.
// 이 화면은 받은 결과만 그린다. 측정 기록 원래 숫자는 위 MY RECORD 영역에만 있고 여기서는 반복하지 않는다.

const fmt = (n, d = 2) => (typeof n === 'number' ? n.toFixed(d) : '—');
const signed = (n, d = 1, u = '') => (typeof n === 'number' ? `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toFixed(d)}${u}` : '—');
// '상위 N%' = 순위 ÷ 인원 올림(최소 1%) — scripts/performance-report.mjs 의 topPct 와 같은 계산
const topN = (x) => Math.max(1, Math.ceil((x.rank / x.n) * 100));
const LEVEL = { ok: null, ref: '표본 적음 · 참고', limited: '분석 제한' };

function SectionHead({ no, en, ko }) {
  return (
    <header className="air-head" data-pdf-block data-pdf-keep>
      <span className="air-no num">{no}</span>
      <div>
        <p className="eyebrow">{en}</p>
        <h3>{ko}</h3>
      </div>
    </header>
  );
}

// (2026-12-21 가독성) 문장 속 핵심 수치(순위·상위 %·초·kg)는 굵게, 줄이 바뀌어도 숫자가 쪼개지지 않게
// 구간 이름(5–27M 등)은 굵게 하지 않고 줄바꿈만 막음
const KEY_NUM = /(\d+–\d+M|\d+명 중 \d+위|상위 \d+%(?! 기준)|[+−-]?\d+(?:\.\d+)?(?:초|kg|m\/s))/g;
function Hl({ text }) {
  return text.split(KEY_NUM).map((part, i) => (i % 2 ? (/^\d+–\d+M$/.test(part) ? <span key={i} className="air-nb">{part}</span> : <b key={i} className="air-hl">{part}</b>) : part));
}

function Notes({ lines }) {
  if (!lines?.length) return null;
  return (
    <ul className="air-notes">
      {lines.map((t) => (
        <li key={t} data-pdf-block><Hl text={t} /></li>
      ))}
    </ul>
  );
}

/* ───── 02 베이스러닝: 전체 분포 위 내 위치 (오른쪽 = 빠름) ───── */
function RunStrip({ row, name, unit = '초', sign = false }) {
  const span = row.max - row.min || 1;
  const pos = (v) => `${Math.min(100, Math.max(0, ((row.max - v) / span) * 100))}%`;
  const val = (v) => (sign ? signed(v, 2) : fmt(v, 2));
  return (
    <div className="air-run">
      <div className="air-run-t">
        <span>{row.label}</span>
        <b className="num">{val(row.player)}{unit}</b>
      </div>
      <div className="air-run-scale" role="img" aria-label={`${row.label}: ${name} ${val(row.player)}${unit}, TOP 10 평균 ${val(row.top10)}${unit}, 중앙값 ${val(row.median)}${unit}`}>
        <span className="air-run-med" style={{ left: pos(row.median) }} title={`중앙값 ${val(row.median)}${unit}`} />
        {row.top10 != null && <span className="air-run-top" style={{ left: pos(row.top10) }} title={`TOP 10 평균 ${val(row.top10)}${unit}`} />}
        <i style={{ left: pos(row.player) }} title={`${name} ${val(row.player)}${unit}`} />
      </div>
      <div className="air-run-foot num">
        <span>느림 {val(row.max)}</span>
        <span className="air-run-pct">{row.pct != null ? `상위 ${topN(row)}% · ${row.n}명 중 ${row.rank}위` : ''}</span>
        <span>빠름 {val(row.min)}</span>
      </div>
    </div>
  );
}

// (2026-12-17) 2루 기록은 비교 집단 카드로, 여기서는 1루 회전 손실(2루 기록 − 직선 55M)만 분포로 표시
function TurnStrip({ turn, name }) {
  return (
    <div className="air-chart" data-pdf-block>
      <div className="air-legend" aria-hidden="true">
        <span><i className="lg-dot" />{name}</span>
        <span><i className="lg-tick" />베이스러닝 TOP 10 평균</span>
        <span><i className="lg-med" />중앙값</span>
      </div>
      <div className="air-runs">
        <RunStrip row={{ ...turn, label: '1루 회전 손실 (2루 기록 − 직선 55M)' }} name={name} sign />
      </div>
    </div>
  );
}

function Groups({ groups, unit, d, lower }) {
  return (
    <>
      <div className="air-groups" data-pdf-block>
        {groups.map((g) => (
          <GroupCard key={g.key} g={g} unit={unit} d={d} lower={lower} />
        ))}
      </div>
      <p className="muted small air-legend-note" data-pdf-block>
        ±는 내 기록과의 차이{lower ? '(− = 더 빠름)' : '(+ = 더 강함)'} · 20명 미만 참고, 10명 미만 분석 제한
      </p>
    </>
  );
}
/* ───── 비교 집단 카드 (악력·55M 스프린트·베이스러닝 공용) ───── */
// lower: 작을수록 좋음(시간) — 차이 색은 '좋은 쪽'이 up
function GroupCard({ g, unit = 'kg', d = 1, lower = false }) {
  const good = (x) => (lower ? x <= 0 : x >= 0);
  const badge = LEVEL[g.level];
  return (
    <div className={`air-group glass${g.level === 'limited' ? ' is-limited' : ''}`}>
      <div className="air-group-top">
        <span className="air-group-label">{g.label}</span>
        <span className="air-n num">N = {g.n}</span>
      </div>
      {g.reason ? (
        <p className="muted small">{g.reason}</p>
      ) : (
        <>
          <div className="air-pct">
            {g.pct != null ? (
              <>
                <small>상위</small>
                <b className="num">{topN(g)}<span className="air-pct-u">%</span></b>
                <span className="muted small num">{g.n}명 중 {g.rank}위</span>
              </>
            ) : (
              <span className="muted small">비교 인원이 적어 상위 %를 표시하지 않습니다</span>
            )}
          </div>
          {g.pct != null && (
            <div className="air-scale" aria-hidden="true">
              <i style={{ left: `${g.pct}%` }} />
              <span className="air-scale-mid" />
              <span className="air-scale-top" />
            </div>
          )}
          <dl className="air-stats num">
            <div><dt>중앙값</dt><dd>{fmt(g.median, d)}{unit} <em className={good(g.diffMedian) ? 'up' : 'down'}>{signed(g.diffMedian, d)}</em></dd></div>
            <div><dt>상위 10% 기준</dt><dd>{fmt(g.top10pct, d)}{unit} <em className={good(g.diffTop10pct) ? 'up' : 'down'}>{signed(g.diffTop10pct, d)}</em></dd></div>
            {g.top10Avg != null && <div><dt>상위 10명 평균</dt><dd>{fmt(g.top10Avg, d)}{unit} <em className={good(g.diffTop10Avg) ? 'up' : 'down'}>{signed(g.diffTop10Avg, d)}</em></dd></div>}
          </dl>
          {badge && <span className="air-badge">{badge}</span>}
        </>
      )}
    </div>
  );
}

/* ───── 03 지표별 백분위 막대 ───── */
function MetricBars({ metrics }) {
  if (!metrics.length) return null;
  return (
    <div className="air-metrics">
      {metrics.map((m) => (
        <div key={m.key} className="air-metric" data-pdf-block>
          <div className="air-metric-t">
            <span>{m.label}</span>
            <b className="num">{m.rank != null ? `상위 ${topN(m)}%` : `백분위 ${Math.round(m.pct)}`}</b>
          </div>
          <div className="air-bar"><i style={{ width: `${Math.max(2, m.pct)}%` }} className={m.pct >= 60 ? 'strong' : m.pct < 50 ? 'gap' : undefined} /><span className="air-bar-mid" /></div>
        </div>
      ))}
      <p className="air-axis muted small" data-pdf-block>전체 측정 선수 기준 · 막대가 길수록 상위 · 가운데 선 = 중간(상위 50%)</p>
    </div>
  );
}

// doc: PDF용 리포트 문서(ReportDocument) 안에서 쓸 때 — 상단 제목·버튼 없이 섹션만
// data-pdf-block = PDF 페이지를 나눌 수 있는 단위, data-pdf-keep = 다음 블록과 같은 페이지에 둠(섹션 제목)
export default function PerformanceReport({ report, name, onDownload, pdfState, doc = false }) {
  if (!report) return null;
  const { sprint, baserun, grip, strength, priority, verdict } = report;
  // 베이스러닝이 들어간 리포트(v2)부터 섹션 번호를 한 칸씩 밀어 씀
  const nos = baserun ? ['01', '02', '03', '04', '05', '06'] : ['01', null, '02', '03', '04', '05'];
  return (
    <section className={doc ? 'air air-doc' : 'air glass'} aria-labelledby={doc ? undefined : 'air-title'}>
      {!doc && (
      <header className="air-top">
        <div className="air-top-row">
          <div>
            <p className="eyebrow">AI Player Performance Report</p>
            <h2 id="air-title">AI 분석 리포트</h2>
          </div>
          {onDownload && (
            <button type="button" className="btn btn-ghost air-pdf-btn air-pdf-hide" onClick={onDownload} disabled={pdfState === 'busy'}>
              {pdfState === 'busy' ? 'PDF 만드는 중…' : 'PDF 다운로드'}
            </button>
          )}
        </div>
        <p className="muted small">
          모든 비교는 <b>전체 측정 선수</b> 기준입니다
          {sprint.population ? ` · 스프린트 ${sprint.population}명` : ''}
          {baserun?.population ? ` · 베이스러닝 ${baserun.population}명` : ''}
          {grip.population ? ` · 악력 ${grip.population}명` : ''}
        </p>
        {pdfState === 'error' && <p className="my-error air-pdf-hide" role="alert">PDF를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}
      </header>
      )}

      {/* 01 */}
      <div className="air-sec">
        <SectionHead no={nos[0]} en="55M Sprint Analysis" ko="55M 스프린트 분석" />
        {sprint.groups?.length > 0 && (
          <>
            <Groups groups={sprint.groups} unit="초" d={3} lower />
            <Notes lines={sprint.groupText} />
          </>
        )}
        {/* (2026-12-18) 구간별 속도 그래프·표·문장 삭제 — 비교 집단 카드만 */}
        {!sprint.groups?.length && <p className="air-empty" data-pdf-block>{sprint.reason}</p>}
      </div>

      {/* 02 베이스러닝 */}
      {baserun && (
        <div className="air-sec">
          <SectionHead no={nos[1]} en="Baserunning Analysis" ko="베이스러닝 분석" />
          {baserun.available ? (
            <>
              {baserun.groups && <Groups groups={baserun.groups} unit="초" d={3} lower />}
              {baserun.turn && <TurnStrip turn={baserun.turn} name={name} />}
              <Notes lines={baserun.text} />
            </>
          ) : (
            <p className="air-empty" data-pdf-block>{baserun.reason}</p>
          )}
        </div>
      )}

      {/* 03 */}
      <div className="air-sec">
        <SectionHead no={nos[2]} en="Grip Strength Analysis" ko="악력 경쟁력 분석" />
        {grip.available ? (
          <>
            <Groups groups={grip.groups} unit="kg" d={1} />
            <Notes lines={grip.text} />
          </>
        ) : (
          <p className="air-empty" data-pdf-block>{grip.reason}</p>
        )}
      </div>

      {/* 04 */}
      <div className="air-sec">
        <SectionHead no={nos[3]} en="Performance Strength & Gap" ko="강점과 개선 여지" />
        <MetricBars metrics={strength.metrics} />
        <Notes lines={strength.text} />
      </div>

      {/* 05 */}
      <div className="air-sec">
        <SectionHead no={nos[4]} en="Development Priority" ko="개선 우선순위" />
        {priority.items.length ? (
          <ol className="air-priority">
            {priority.items.map((it, i) => (
              <li key={it.title} className="glass" data-pdf-block>
                <span className="air-rank num">{i + 1}</span>
                <div>
                  <h4>{it.title}</h4>
                  <p><Hl text={it.text} /></p>
                  <ul>
                    {it.tips.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <p className="air-target"><Hl text={it.target} /></p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="air-empty" data-pdf-block>비교할 수 있는 측정 지표가 없어 우선순위를 제시하지 않습니다.</p>
        )}
        <p className="muted small" data-pdf-block>{priority.note}</p>
      </div>

      {/* 06 */}
      <div className="air-sec">
        <SectionHead no={nos[5]} en="AI Scouting Verdict" ko="종합 평가" />
        <blockquote className="air-verdict" data-pdf-block>
          {/* (2026-12-21) ① ② ③ 번호로 한 문장씩 정리 — 원문자 대신 원+숫자(글꼴·기기마다 크기가 달라지지 않게) */}
          {verdict.map((v, i) => (
            <p key={v} className="air-verdict-item">
              <span className="air-verdict-no num" aria-hidden="true">{i + 1}</span>
              <span><Hl text={v} /></span>
            </p>
          ))}
        </blockquote>
      </div>

      <p className="air-foot muted small" data-pdf-block>
        이 리포트는 컴바인 측정 데이터와 전체 참가 선수 통계를 바탕으로 자동 작성되었습니다. 측정 당일 컨디션·환경에 따라 달라질 수 있는 참고 자료입니다.
      </p>
    </section>
  );
}
