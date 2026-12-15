import { useState } from 'react';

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

function Notes({ lines }) {
  if (!lines?.length) return null;
  return (
    <ul className="air-notes">
      {lines.map((t) => (
        <li key={t} data-pdf-block>{t}</li>
      ))}
    </ul>
  );
}

/* ───── 01 구간별 평균 속도 꺾은선 그래프 (선수 vs 전체 55M TOP 10 평균) ───── */
function SprintChart({ segments, name }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = 280, L = 52, R = 112, T = 24, B = 44;
  const vals = segments.flatMap((s) => [s.player, s.top10]).filter((v) => typeof v === 'number');
  const lo = Math.floor(Math.min(...vals) - 0.4), hi = Math.ceil(Math.max(...vals) + 0.4);
  const x = (i) => L + ((W - L - R) * (i + 0.5)) / segments.length;
  const y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const ticks = [];
  for (let v = lo; v <= hi; v += hi - lo > 6 ? 2 : 1) ticks.push(v);
  const path = (key) => {
    const pts = segments.map((s, i) => (typeof s[key] === 'number' ? [x(i), y(s[key])] : null));
    let d = '';
    pts.forEach((p, i) => {
      if (!p) return;
      d += `${d && pts[i - 1] ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    });
    return d;
  };
  const last = (key) => {
    for (let i = segments.length - 1; i >= 0; i--) if (typeof segments[i][key] === 'number') return [x(i), y(segments[i][key])];
    return null;
  };
  const lp = last('player'), lt = last('top10');
  // 끝 라벨이 겹치지 않게 위아래로 벌림
  let ly = { p: lp?.[1], t: lt?.[1] };
  if (lp && lt && Math.abs(lp[1] - lt[1]) < 18) {
    const mid = (lp[1] + lt[1]) / 2;
    const up = lp[1] <= lt[1];
    ly = { p: mid + (up ? -10 : 10), t: mid + (up ? 10 : -10) };
  }
  const h = hover != null ? segments[hover] : null;

  return (
    <div className="air-chart">
      <div data-pdf-block>
      <div className="air-legend" aria-hidden="true">
        <span><i className="lg-player" />{name}</span>
        <span><i className="lg-top" />전체 55M TOP 10 평균</span>
      </div>
      <div className="air-chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`구간별 평균 속도: ${segments.map((s) => `${s.label} ${name} ${fmt(s.player)}m/s, TOP 10 평균 ${fmt(s.top10)}m/s`).join('; ')}`}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R + 24} y1={y(v)} y2={y(v)} className="air-grid" />
              <text x={L - 10} y={y(v) + 4} className="air-tick" textAnchor="end">{v}</text>
            </g>
          ))}
          <text x={L - 10} y={T - 10} className="air-tick" textAnchor="end">m/s</text>
          {segments.map((s, i) => (
            <text key={s.key} x={x(i)} y={H - 16} className="air-xlab" textAnchor="middle">{s.label}</text>
          ))}
          {h && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="air-cross" />}
          <path d={path('top10')} className="air-line-top" />
          <path d={path('player')} className="air-line-player" />
          {segments.map((s, i) => (
            <g key={s.key}>
              {typeof s.top10 === 'number' && <circle cx={x(i)} cy={y(s.top10)} r={hover === i ? 6 : 4.5} className="air-dot-top" />}
              {typeof s.player === 'number' && <circle cx={x(i)} cy={y(s.player)} r={hover === i ? 7 : 5.5} className="air-dot-player" />}
            </g>
          ))}
          {lp && <text x={lp[0] + 14} y={ly.p + 4} className="air-end air-end-player">{name}</text>}
          {lt && <text x={lt[0] + 14} y={ly.t + 4} className="air-end">TOP 10 평균</text>}
          {/* 마우스·터치 영역 (점보다 넓게) */}
          {segments.map((s, i) => (
            <rect
              key={s.key}
              x={x(i) - (W - L - R) / segments.length / 2}
              y={T}
              width={(W - L - R) / segments.length}
              height={H - T - B}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onTouchStart={() => setHover(i)}
            />
          ))}
        </svg>
        {h && (
          <div className="air-tip" style={{ left: `${(x(hover) / W) * 100}%` }} role="status">
            <b>{h.label}</b>
            <span><i className="lg-player" />{name} {fmt(h.player)}m/s{h.time != null ? ` · ${fmt(h.time, 3)}초` : ''}</span>
            <span><i className="lg-top" />TOP 10 평균 {fmt(h.top10)}m/s{h.top10Time != null ? ` · ${fmt(h.top10Time, 3)}초` : ''}</span>
            <span className="muted">차이 {typeof h.diff === 'number' ? signed(h.diff, 2, 'm/s') : h.reason ?? '—'}</span>
          </div>
        )}
      </div>
      </div>
      {/* 표로 보기 (그래프를 읽기 어려운 경우) */}
      <table className="air-table num" data-pdf-block>
        <caption className="sr-only">구간별 평균 속도·구간 시간 비교표</caption>
        <thead>
          <tr><th scope="col">구간</th><th scope="col">{name}<small className="air-sub">속도 · 구간 시간</small></th><th scope="col">TOP 10 평균<small className="air-sub">속도 · 구간 시간</small></th><th scope="col">속도 차이</th><th scope="col">늦어진 시간</th></tr>
        </thead>
        <tbody>
          {segments.map((s) => (
            <tr key={s.key}>
              <th scope="row">{s.label}</th>
              <td>
                {s.player != null ? (
                  <>
                    {fmt(s.player)} m/s
                    {s.time != null && <small className="air-sub">{fmt(s.time, 3)}초</small>}
                  </>
                ) : (
                  <span className="muted">제외</span>
                )}
              </td>
              <td>
                {fmt(s.top10)} m/s
                {s.top10Time != null && <small className="air-sub">{fmt(s.top10Time, 3)}초</small>}
              </td>
              <td className={s.diff > 0 ? 'up' : s.diff < 0 ? 'down' : undefined}>{s.diff != null ? signed(s.diff, 2) : '—'}</td>
              <td>{s.timeGap != null ? (s.timeGap > 0.005 ? `${fmt(s.timeGap)}초${s.share ? ` · ${s.share}%` : ''}` : '없음') : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

function Baserun({ b, name }) {
  const rows = [b.total, ...b.segments];
  return (
    <div className="air-chart">
      <div data-pdf-block>
      <div className="air-legend" aria-hidden="true">
        <span><i className="lg-dot" />{name}</span>
        <span><i className="lg-tick" />베이스러닝 TOP 10 평균</span>
        <span><i className="lg-med" />중앙값</span>
      </div>
      <div className="air-runs">
        {rows.map((r) => (
          <RunStrip key={r.key} row={r} name={name} />
        ))}
        {b.turn && <RunStrip row={{ ...b.turn, label: '1루 회전 손실 (2루 기록 − 직선 55M)' }} name={name} sign />}
      </div>
      </div>
      <table className="air-table num" data-pdf-block>
        <caption className="sr-only">베이스러닝 구간 비교표</caption>
        <thead>
          <tr><th scope="col">구간</th><th scope="col">{name}</th><th scope="col">TOP 10 평균</th><th scope="col">차이</th><th scope="col">늦어진 비중</th></tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.key}>
              <th scope="row">{s.label}</th>
              <td>{fmt(s.player)}초</td>
              <td>{fmt(s.top10)}초</td>
              <td className={s.diff < 0 ? 'up' : s.diff > 0 ? 'down' : undefined}>{s.diff != null ? signed(s.diff, 2) : '—'}</td>
              <td>{s.key === 'total' ? '—' : s.diff > 0.005 ? `${s.share}%` : '없음'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ───── 03 악력 비교 집단 카드 ───── */
function GripGroup({ g }) {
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
            <div><dt>중앙값</dt><dd>{fmt(g.median, 1)}kg <em className={g.diffMedian >= 0 ? 'up' : 'down'}>{signed(g.diffMedian, 1)}</em></dd></div>
            <div><dt>상위 10% 기준</dt><dd>{fmt(g.top10pct, 1)}kg <em className={g.diffTop10pct >= 0 ? 'up' : 'down'}>{signed(g.diffTop10pct, 1)}</em></dd></div>
            {g.top10Avg != null && <div><dt>상위 10명 평균</dt><dd>{fmt(g.top10Avg, 1)}kg <em className={g.diffTop10Avg >= 0 ? 'up' : 'down'}>{signed(g.diffTop10Avg, 1)}</em></dd></div>}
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
        <SectionHead no={nos[0]} en="Sprint Performance Analysis" ko="구간별 속도 분석" />
        {sprint.available ? (
          <>
            <SprintChart segments={sprint.segments} name={name} />
            <Notes lines={sprint.text} />
          </>
        ) : (
          <p className="air-empty" data-pdf-block>{sprint.reason}</p>
        )}
      </div>

      {/* 02 베이스러닝 */}
      {baserun && (
        <div className="air-sec">
          <SectionHead no={nos[1]} en="Baserunning Analysis" ko="베이스러닝 분석" />
          {baserun.available ? (
            <>
              <Baserun b={baserun} name={name} />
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
            <div className="air-groups" data-pdf-block>
              {grip.groups.map((g) => (
                <GripGroup key={g.key} g={g} />
              ))}
            </div>
            <p className="muted small air-legend-note" data-pdf-block>± 는 내 기록과의 차이 (예: 중앙값 +2.0 = 중앙값보다 2.0kg 높음). 비교 인원 20명 미만은 참고, 10명 미만은 분석 제한.</p>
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
                  <p>{it.text}</p>
                  <ul>
                    {it.tips.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <p className="air-target">{it.target}</p>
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
        <blockquote className="air-verdict" data-pdf-block>{verdict.join(' ')}</blockquote>
      </div>

      <p className="air-foot muted small" data-pdf-block>
        이 리포트는 컴바인 측정 데이터와 전체 참가 선수 통계를 바탕으로 자동 작성되었습니다. 측정 당일 컨디션·환경에 따라 달라질 수 있는 참고 자료입니다.
      </p>
    </section>
  );
}
