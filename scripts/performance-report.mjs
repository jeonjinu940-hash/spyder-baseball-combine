// AI PLAYER PERFORMANCE REPORT — 선수별 분석 리포트 생성 (명세: SPYDER_BASEBALL_COMBINE_AI_PERFORMANCE_REPORT_PRD.md)
//
// · 통계는 전부 여기서 계산한다(모집단 = 전체 측정 선수). 해석 문장은 계산 결과에서만 만든다 — 없는 수치·비교는 만들지 않는다.
// · 결과는 선수 본인의 '나의 기록' 암호화 파일(public/my/)에만 들어간다. 다른 선수 개인 기록은 넣지 않고 집단 통계(중앙값 등)만 넣는다.
// · 측정 기록 숫자(5m·27m·55m·악력 원래 값)는 문장에 반복하지 않는다 — 차이·백분위·순위로만 설명.

const SEGMENTS = [
  { key: 's1', label: '0–5M', dist: 5, name: '스타트(0–5M)' },
  { key: 's2', label: '5–27M', dist: 22, name: '가속(5–27M)' },
  { key: 's3', label: '27–55M', dist: 28, name: '최고 속도 구간(27–55M)' },
];
// 55M 베이스러닝 (홈→1루→2루, 엑셀 1루·2루 = 누적 시간). 베이스 간 27.43m
const BASE_DIST = 27.43;
const TURN_MIN = -0.5; // 2루 기록 − 55M 직선 기록(초). 범위 밖이면 측정 오류로 보고 제외
const TURN_MAX = 3;
const TOP_N = 10;
const SPEED_MIN = 2; // m/s — 이 범위를 벗어나면 측정 오류로 보고 제외
const SPEED_MAX = 12;
// 표본 기준: 20명 이상 = 비교 가능, 10~19명 = 참고, 10명 미만 = 분석 제한(백분위 표시 안 함)
const N_OK = 20;
const N_REF = 10;

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const gradeOf = (g) => (String(g ?? '').match(/[1-3]/) ?? [null])[0];
// 받침 유무로 조사 고르기: josa('악력', '이', '가') → '악력이', josa('속도', '이', '가') → '속도가'
const josa = (w, a, b) => { const c = [...String(w)].reverse().find((ch) => /[가-힣]/.test(ch)); return w + (c && (c.charCodeAt(0) - 0xac00) % 28 ? a : b); };
const signed = (n, d = 1, unit = '') => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toFixed(d)}${unit}`;

// 구간 소요 시간 → 평균 속도. 유효하지 않으면 { reason }
function segments(p) {
  const m5 = num(p.m5), m27 = num(p.m27), m55 = num(p.m55);
  const times = {
    s1: m5,
    s2: m5 != null && m27 != null ? m27 - m5 : null,
    s3: m27 != null && m55 != null ? m55 - m27 : null,
  };
  const out = {};
  for (const s of SEGMENTS) {
    const t = times[s.key];
    if (t == null) out[s.key] = { reason: '구간 기록 없음' };
    else if (t <= 0) out[s.key] = { reason: '구간 시간이 0 이하(기록 확인 필요)' };
    else {
      const v = s.dist / t;
      out[s.key] = v < SPEED_MIN || v > SPEED_MAX ? { reason: '측정 범위를 벗어난 값(기록 확인 필요)' } : { time: t, speed: v };
    }
  }
  return out;
}

// 백분위(0~100, 높을수록 좋음): 나보다 낮은 사람 + 동점자의 절반 / (N-1). 순위: 1 + 나보다 좋은 사람 수
function standing(value, values) {
  const n = values.length;
  const below = values.filter((x) => x < value).length;
  const equal = values.filter((x) => x === value).length - 1;
  return {
    n,
    rank: 1 + values.filter((x) => x > value).length,
    pct: n >= 2 ? r1(((below + equal / 2) / (n - 1)) * 100) : null,
  };
}
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const level = (n) => (n >= N_OK ? 'ok' : n >= N_REF ? 'ref' : 'limited');

// (2026-12-17) 비교 집단별 위치 — 악력·55M 스프린트·베이스러닝(2루) 공용
// 전체 측정 선수 / 같은 학년 / 같은 포지션 / 같은 학년·포지션. lower = 작을수록 좋음(시간)
function compareGroups(p, value, pool, getV, { lower = false, d = 1 } = {}) {
  if (value == null) return [];
  const rd = d === 1 ? r1 : r3;
  const grade = gradeOf(p.grade);
  const pos = p.position || null;
  const defs = [
    { key: 'all', label: '전체 측정 선수', filter: () => true },
    { key: 'grade', label: grade ? `${grade}학년` : '동일 학년', filter: (q) => grade && gradeOf(q.grade) === grade, missing: !grade && '학년 정보 없음' },
    { key: 'position', label: pos ?? '동일 포지션', filter: (q) => pos && q.position === pos, missing: !pos && '포지션 정보 없음' },
    { key: 'gradePos', label: grade && pos ? `${grade}학년 · ${pos}` : '동일 학년·포지션', filter: (q) => grade && pos && gradeOf(q.grade) === grade && q.position === pos, missing: (!grade || !pos) && '학년·포지션 정보 없음' },
  ];
  return defs.map((def) => {
    if (def.missing) return { key: def.key, label: def.label, n: 0, level: 'limited', reason: def.missing };
    const vals = pool.filter(def.filter).map(getV);
    const st = lower ? standingLow(value, vals) : standing(value, vals);
    const med = median(vals);
    const best = [...vals].sort((a, b) => (lower ? a - b : b - a));
    const line = best[Math.max(0, Math.ceil(vals.length * 0.1) - 1)]; // 상위 10% 기준값(경계)
    const lv = level(vals.length);
    const top10 = best.slice(0, TOP_N);
    return {
      key: def.key, label: def.label, n: vals.length, level: lv,
      median: rd(med), top10pct: rd(line),
      diffMedian: rd(value - med), diffTop10pct: rd(value - line), // 시간은 − 가 더 빠름
      pct: lv === 'limited' ? null : st.pct,
      rank: st.rank,
      ...(def.key === 'all' && top10.length ? { top10Avg: rd(top10.reduce((a, b) => a + b, 0) / top10.length), diffTop10Avg: rd(value - top10.reduce((a, b) => a + b, 0) / top10.length) } : {}),
    };
  });
}
const TIPS = {
  s1: ['출발 자세에서 첫 2~3보를 낮고 강하게 밀어내는 스타트 드릴(폴링 스타트, 벽 드릴)', '짧은 거리(5~10m) 반복 스프린트로 반응·초기 가속 연습', '하체 순발력(박스 점프, 메디신볼 던지기) 보강'],
  s2: ['5~30m 가속 구간에서 상체 각도를 점진적으로 세우는 자세 전환 연습', '썰매 끌기·언덕 달리기 같은 저항 가속 훈련', '보폭과 보빈도를 함께 늘리는 마크 러닝(콘 간격 달리기)'],
  s3: ['플라잉 스프린트(20m 가속 후 20~30m 전력)로 최고 속도 구간 감각 익히기', '팔치기·상체 이완을 유지하는 최고 속도 유지 연습', '60~80m 반복 질주로 속도 지구력 보강'],
  b1: ['타격 자세에서 출발해 첫 3보를 1루 방향으로 곧게 내딛는 스타트 연습', '1루까지 전력 질주 반복(1루 직전에서 속도를 줄이지 않기)', '1루 3~4m 앞에서 라운딩을 준비하는 진입 각도 연습'],
  b2: ['1루 앞에서 바깥으로 살짝 벌렸다가 베이스 안쪽 모서리를 밟는 라운딩 연습', '콘 곡선 달리기로 몸을 안쪽으로 기울이며 속도를 유지하는 감각 익히기', '베이스를 밟은 뒤 첫 3보를 2루 방향으로 곧게 재가속하는 연습'],
};

// 베이스러닝 구간 시간. 유효하지 않으면 null
function baseSplits(p) {
  const b1 = num(p.b1), b2 = num(p.b2);
  if (b1 == null || b2 == null) return null;
  const t = { b1, b2: b2 - b1, total: b2 };
  for (const k of ['b1', 'b2']) {
    const v = BASE_DIST / t[k];
    if (!(t[k] > 0) || v < SPEED_MIN || v > SPEED_MAX) return null;
  }
  const m55 = num(p.m55);
  const turn = m55 != null ? b2 - m55 : null;
  t.turn = turn != null && turn >= TURN_MIN && turn <= TURN_MAX ? turn : null;
  return t;
}
// 화면·문장 표기용 '상위 N%' (2026-12-15: 백분위 대신). 순위 ÷ 인원을 올림, 최소 1%
const topPct = (x) => `상위 ${Math.max(1, Math.ceil((x.rank / x.n) * 100))}%`;
// 시간 기록(낮을수록 좋음)의 백분위·순위
const standingLow = (v, values) => standing(-v, values.map((x) => -x));

// measured: import-excel 의 전체 측정 선수 → Map(선수 → report)
export function buildPerformanceReports(measured, { order }) {
  /* ── 스프린트 모집단 ── */
  const seg = new Map(measured.map((p) => [p, segments(p)]));
  const sprinters = measured.filter((p) => num(p.m55) != null).sort(order);
  const top = sprinters.slice(0, TOP_N);
  const topAvg = {};
  for (const s of SEGMENTS) {
    const ok = top.map((p) => seg.get(p)[s.key]).filter((x) => x.speed != null);
    // 평균 속도 = 각 선수 구간 속도의 평균, 평균 시간 = 각 선수 구간 시간의 평균 (표에 둘 다 표시)
    topAvg[s.key] = ok.length ? { speed: ok.reduce((a, x) => a + x.speed, 0) / ok.length, time: ok.reduce((a, x) => a + x.time, 0) / ok.length, n: ok.length } : null;
  }
  const segAll = Object.fromEntries(SEGMENTS.map((s) => [s.key, measured.map((p) => seg.get(p)[s.key].speed).filter((x) => x != null)]));

  /* ── 악력 모집단 ── */
  const gripPlayers = measured.filter((p) => num(p.grip) != null);
  const gripAll = gripPlayers.map((p) => p.grip);

  /* ── 베이스러닝 모집단 (2루 기록 기준 TOP 10) ── */
  const bs = new Map(measured.map((p) => [p, baseSplits(p)]));
  const runners = measured.filter((p) => bs.get(p)).sort((a, b) => bs.get(a).total - bs.get(b).total || bs.get(a).b1 - bs.get(b).b1 || (a.seq ?? 0) - (b.seq ?? 0));
  const baseTop = runners.slice(0, TOP_N);
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const baseVals = Object.fromEntries(['b1', 'b2', 'total', 'turn'].map((k) => [k, runners.map((p) => bs.get(p)[k]).filter((x) => x != null)]));
  // 2루 기록 비교 집단 = 실시간 순위·선수 상세와 같은 기준(2루 기록이 있고 1루 < 2루)
  const basePool = measured.filter((p) => num(p.b2) != null && (num(p.b1) == null || p.b1 < p.b2));
  const baseOrder = [...basePool].sort((a, b) => a.b2 - b.b2);
  const baseTop10 = baseOrder.slice(0, TOP_N);
  const baseTopAvg = Object.fromEntries(['b1', 'b2', 'total', 'turn'].map((k) => [k, avg(baseTop.map((p) => bs.get(p)[k]).filter((x) => x != null))]));

  const reports = new Map();
  for (const p of measured) reports.set(p, buildOne(p));
  return { reports, summary: { sprinters: sprinters.length, gripN: gripAll.length, top10: topAvg, runners: basePool.length, baseTop10: baseTopAvg } };

  function buildOne(p) {
    const name = p.name;
    /* ─────────── 01 SPRINT ─────────── */
    const ps = seg.get(p);
    const segs = SEGMENTS.map((s) => {
      const me = ps[s.key];
      const t10 = topAvg[s.key];
      const row = { key: s.key, label: s.label, dist: s.dist, top10: t10 ? r3(t10.speed) : null, top10Time: t10 ? r3(t10.time) : null, top10N: t10?.n ?? 0 };
      if (me.speed == null) return { ...row, player: null, reason: me.reason };
      const st = standing(me.speed, segAll[s.key]);
      row.player = r3(me.speed);
      row.time = r3(me.time); // 구간 시간(초)
      row.pct = st.pct;
      row.rank = st.rank;
      row.n = st.n;
      if (t10) {
        row.diff = r3(me.speed - t10.speed); // m/s (+ = TOP10보다 빠름)
        row.diffPct = r1(((me.speed - t10.speed) / t10.speed) * 100);
        row.timeGap = r3(me.time - t10.time); // 초 (+ = TOP10 평균 구간 시간보다 늦음)
      }
      return row;
    });
    const valid = segs.filter((s) => s.player != null && s.timeGap != null);
    const lossSum = valid.reduce((a, s) => a + Math.max(0, s.timeGap), 0);
    valid.forEach((s) => (s.share = lossSum > 0 ? Math.round((Math.max(0, s.timeGap) / lossSum) * 100) : 0));
    const sprintOk = valid.length > 0;
    const inTop10 = top.includes(p);
    const sprintGroups = compareGroups(p, num(p.m55), sprinters, (q) => q.m55, { lower: true, d: 3 });
    const sprint = { available: sprintOk, groups: sprintGroups, segments: segs, totalGap: sprintOk ? r3(valid.reduce((a, s) => a + s.timeGap, 0)) : null, inTop10, population: sprinters.length };
    if (!sprintOk) sprint.reason = num(p.m55) == null ? '스프린트 측정 기록이 없어 구간 분석을 할 수 없습니다.' : '유효한 구간 기록이 없어 구간 분석을 할 수 없습니다.';
    sprint.groupText = timeGroupText(sprintGroups, '55M 기록');
    sprint.text = sprintOk ? sprintText(segs, valid, inTop10, lossSum) : [];

    /* ─────────── BASERUNNING (55M 홈→1루→2루) ─────────── */
    const myB = bs.get(p);
    const baseRow = (k, label) => {
      const v = myB[k];
      if (v == null) return null;
      const vals = baseVals[k];
      const st = standingLow(v, vals);
      const t10 = baseTopAvg[k];
      return {
        key: k, label, player: r3(v), pct: st.pct, rank: st.rank, n: st.n,
        median: r3(median(vals)), top10: t10 != null ? r3(t10) : null,
        diff: t10 != null ? r3(v - t10) : null, // 초 (+ = TOP10보다 늦음)
        min: r3(Math.min(...vals)), max: r3(Math.max(...vals)),
      };
    };
    let baserun;
    const inBasePool = basePool.includes(p);
    if (!inBasePool) {
      baserun = {
        available: false, population: basePool.length,
        reason: num(p.b2) == null ? '베이스러닝 측정 기록이 없어 베이스러닝 분석을 할 수 없습니다.' : '베이스러닝 기록을 확인할 수 없어 분석에서 제외했습니다.',
        text: [],
      };
    } else {
      // (2026-12-17) 홈→1루·1루→2루 구간은 리포트에서 제외 — 2루 기록을 비교 집단별 상위 %로
      const bGroups = compareGroups(p, p.b2, basePool, (q) => q.b2, { lower: true, d: 3 });
      const all = bGroups[0];
      baserun = {
        available: true, population: basePool.length, inTop10: baseTop10.includes(p),
        groups: bGroups,
        total: { key: 'total', label: '2루 기록', pct: all.pct, rank: all.rank, n: all.n, diff: all.diffTop10Avg ?? null },
        turn: myB ? baseRow('turn', '직선 55M 대비') : null,
      };
      baserun.groupText = timeGroupText(bGroups, '2루 기록');
      baserun.text = baserunText(baserun);
    }

    /* ─────────── 02 GRIP ─────────── */
    const g = num(p.grip);
    const groups = compareGroups(p, g, gripPlayers, (q) => q.grip, { lower: false, d: 1 });    const grip = { available: g != null, groups, population: gripAll.length };
    if (g == null) grip.reason = '악력 측정 기록이 없어 악력 분석을 할 수 없습니다.';
    grip.text = g != null ? gripText(groups) : [];

    /* ─────────── 03 STRENGTH & GAP ─────────── */
    const metrics = [
      ...valid.filter((s) => s.pct != null).map((s) => ({ key: s.key, label: `${SEGMENTS.find((x) => x.key === s.key).name} 속도`, pct: s.pct, n: s.n, rank: s.rank })),
      ...(baserun.available && baserun.total.pct != null ? [{ key: 'baserun', label: '베이스러닝(2루 기록)', pct: baserun.total.pct, n: baserun.total.n, rank: baserun.total.rank }] : []),
      ...(baserun.available && baserun.turn?.pct != null ? [{ key: 'turn', label: '1루 회전 효율(직선 대비)', pct: baserun.turn.pct, n: baserun.turn.n, rank: baserun.turn.rank }] : []),
      ...(groups[0]?.pct != null ? [{ key: 'grip', label: '악력', pct: groups[0].pct, n: groups[0].n, rank: groups[0].rank }] : []),
    ].sort((a, b) => b.pct - a.pct);
    const strengths = metrics.filter((m) => m.pct >= 60);
    const gaps = [...metrics].reverse().filter((m) => m.pct < 50);
    const strength = { metrics, text: strengthText(metrics, strengths, gaps, groups) };

    /* ─────────── 04 DEVELOPMENT PRIORITY ─────────── */
    const priority = priorityItems(valid, lossSum, groups, baserun);

    /* ─────────── 05 VERDICT ─────────── */
    const verdict = verdictText({ valid, lossSum, inTop10, groups, metrics, sprintOk, hasGrip: g != null, baserun, sprintGroups });

    return { v: 3, generatedFrom: 'stats', sprint, baserun, grip, strength, priority, verdict };
  }

  /* ───────── 문장 만들기 (계산 결과만 사용) ───────── */
  function sprintText(segs, valid, inTop10, lossSum) {
    const out = [];
    const sp = valid.map((s) => s.player);
    // 속도 변화 패턴: 구간별로 TOP 10 대비 몇 % 수준인지 비교해 상대적으로 강한 구간을 찾는다
    if (valid.length === 3) {
      const [a, b, c] = valid;
      const rel = [...valid].sort((x, y) => y.diffPct - x.diffPct);
      const spread = rel[0].diffPct - rel[2].diffPct;
      const lead = 'TOP 10 평균 속도와의 비율로 보면';
      if (spread < 2) out.push(`${lead} 세 구간이 비슷한 수준으로, 구간별 편차가 작은 고른 패턴입니다.`);
      else if (rel[0].key === 's1' && rel[2].key === 's3') out.push(`${lead} 스타트(0–5M)가 가장 근접하고 뒤 구간으로 갈수록 차이가 커지는 초반형 패턴입니다.`);
      else if (rel[0].key === 's1') out.push(`${lead} 스타트(0–5M)가 가장 근접하고, 5–27M 가속 구간이 가장 뒤처지는 패턴입니다.`);
      else if (rel[0].key === 's3' && rel[2].key === 's1') out.push(`${lead} 스타트(0–5M)가 가장 뒤처지고 후반으로 갈수록 차이가 줄어드는 후반 가속형 패턴입니다.`);
      else if (rel[0].key === 's3') out.push(`${lead} 후반 27–55M 구간이 가장 근접하고, 5–27M 가속 구간이 가장 뒤처지는 패턴입니다.`);
      else out.push(`${lead} 5–27M 가속 구간이 가장 근접하고, ${rel[2].label} 구간이 가장 뒤처지는 패턴입니다.`);
      if (c.player < b.player) out.push('27–55M 구간 평균 속도가 5–27M 구간보다 낮아, 최고 속도를 끝까지 유지하는 것이 과제입니다.');
      void a;
    } else if (sp.length) {
      out.push(`일부 구간 기록이 유효하지 않아 ${valid.map((s) => s.label).join('·')} 구간만 비교했습니다.`);
    }
    // TOP10 대비
    const behind = valid.filter((s) => s.timeGap > 0.005).sort((a, b) => b.timeGap - a.timeGap);
    const ahead = valid.filter((s) => s.diff > 0);
    if (inTop10) out.push('55M 기록 기준 전체 TOP 10에 포함된 선수로, TOP 10 평균은 본인 기록도 포함된 값입니다.');
    if (!behind.length) out.push('모든 비교 구간에서 TOP 10 평균과 같거나 더 빠른 속도를 기록했습니다.');
    else {
      const w = behind[0];
      out.push(`시간으로 가장 많이 늦어진 구간은 ${w.label}입니다. 평균 속도가 TOP 10보다 ${Math.abs(w.diffPct).toFixed(1)}%(${Math.abs(w.diff).toFixed(2)}m/s) 낮고, 이 구간에서만 약 ${w.timeGap.toFixed(2)}초가 벌어졌습니다.`);
      if (behind.length > 1 && lossSum > 0) {
        out.push(`TOP 10 대비 늦어진 시간의 구간별 비중은 ${behind.map((s) => `${s.label} ${s.share}%`).join(' · ')}입니다.`);
      }
    }
    if (ahead.length && behind.length) out.push(`${ahead.map((s) => s.label).join('·')} 구간은 TOP 10 평균보다 빨라 강점으로 볼 수 있습니다.`);
    const invalid = segs.filter((s) => s.player == null);
    if (invalid.length) out.push(`${invalid.map((s) => `${s.label}(${s.reason})`).join(', ')} 구간은 계산에서 제외했습니다.`);
    return out;
  }

  // 시간 기록(55M·2루) 비교 집단 문장 — 작을수록 좋음
  function timeGroupText(groups, noun) {
    const out = [];
    const all = groups[0];
    if (!all || all.reason) return out;
    const band = (pct) => (pct >= 90 ? '최상위권' : pct >= 75 ? '상위권' : pct >= 50 ? '중상위권' : pct >= 25 ? '중하위권' : '하위권');
    const vsMed = (d) => (Math.abs(d) < 0.0005 ? '중앙값과 같은 수준' : d < 0 ? `중앙값보다 ${Math.abs(d).toFixed(2)}초 빠르고` : `중앙값보다 ${d.toFixed(2)}초 느리고`);
    if (all.pct != null) out.push(`${josa(noun, '은', '는')} 전체 측정 선수 ${all.n}명 중 ${all.rank}위(${topPct(all)})로 ${band(all.pct)}에 해당합니다.`);
    if (all.diffTop10pct <= 0) out.push('전체 상위 10% 기준 안에 드는 기록으로, 확실한 강점입니다.');
    else out.push(`전체 상위 10% 기준까지는 ${all.diffTop10pct.toFixed(2)}초 차이가 있습니다.`);
    for (const k of ['grade', 'position', 'gradePos']) {
      const gr = groups.find((x) => x.key === k);
      if (!gr || gr.reason) continue;
      if (gr.level === 'limited') {
        out.push(`${gr.label} 그룹은 비교 가능한 선수가 ${gr.n}명뿐이라 순위·상위 %는 표시하지 않고 참고 정보로만 봅니다.`);
        continue;
      }
      const rel = vsMed(gr.diffMedian);
      out.push(`${gr.label} ${gr.n}명 기준으로는 ${rel}${rel.endsWith('수준') ? '이고' : ''} ${topPct(gr)}${gr.level === 'ref' ? '(표본이 적어 참고용)' : ''}입니다.`);
    }
    return out;
  }

  function baserunText(b) {
    const out = [...b.groupText];
    if (b.inTop10) out.push('2루 기록 기준 베이스러닝 TOP 10에 포함된 선수입니다.');
    const tr = b.turn;
    if (tr) {
      const how = tr.player >= 0 ? `${tr.player.toFixed(2)}초 더 걸렸습니다` : `${Math.abs(tr.player).toFixed(2)}초 덜 걸렸습니다`;
      const judge = tr.pct >= 60 ? '1루를 도는 동작에서 잃는 시간이 적은 편입니다' : tr.pct < 40 ? '1루를 도는 동작에서 잃는 시간이 큰 편입니다' : '1루를 돌며 잃는 시간은 중간 수준입니다';
      out.push(`같은 55M라도 직선 스프린트보다 ${how}(전체 중앙값 ${tr.median.toFixed(2)}초). ${judge}(${topPct(tr)}).`);
    } else out.push('직선 55M 기록이 없어 1루 회전 효율(직선 대비 시간 차이)은 비교하지 않았습니다.');
    return out;
  }
  function gripText(groups) {
    const out = [];
    const all = groups[0];
    const band = (pct) => (pct >= 90 ? '최상위권' : pct >= 75 ? '상위권' : pct >= 50 ? '중상위권' : pct >= 25 ? '중하위권' : '하위권');
    if (all.pct != null) out.push(`전체 측정 선수 ${all.n}명 중 ${all.rank}위(${topPct(all)})로 ${band(all.pct)}에 해당합니다. 전체 중앙값과의 차이는 ${signed(all.diffMedian, 1, 'kg')}입니다.`);
    if (all.diffTop10pct >= 0) out.push('전체 상위 10% 기준값 이상으로, 악력은 전체 참가자 중 확실한 강점입니다.');
    else out.push(`전체 상위 10% 기준값까지는 ${Math.abs(all.diffTop10pct).toFixed(1)}kg 차이가 있습니다.`);
    for (const k of ['grade', 'position', 'gradePos']) {
      const gr = groups.find((x) => x.key === k);
      if (!gr || gr.reason) continue;
      if (gr.level === 'limited') {
        out.push(`${gr.label} 그룹은 비교 가능한 선수가 ${gr.n}명뿐이라 순위·상위 %는 표시하지 않고 참고 정보로만 봅니다.`);
        continue;
      }
      const rel = Math.abs(gr.diffMedian) < 0.05 ? '중앙값과 같은 수준이고' : gr.diffMedian > 0 ? `중앙값보다 ${gr.diffMedian.toFixed(1)}kg 높고` : `중앙값보다 ${Math.abs(gr.diffMedian).toFixed(1)}kg 낮고`;
      out.push(`${gr.label} ${gr.n}명 기준으로는 ${rel} ${topPct(gr)}${gr.level === 'ref' ? '(표본이 적어 참고용)' : ''}입니다.`);
    }
    out.push('악력은 상체·손의 근력 지표일 뿐, 타격 파워나 송구 능력을 직접 판단하는 기준은 아닙니다.');
    return out;
  }

  function strengthText(metrics, strengths, gaps, groups) {
    if (!metrics.length) return ['비교할 수 있는 측정 지표가 없어 강점·개선 여지를 판단하지 않습니다.'];
    const out = [];
    if (strengths.length) out.push(`전체 측정 선수 대비 가장 두드러지는 지표는 ${strengths[0].label}(${topPct(strengths[0])})입니다.${strengths[1] ? ` ${strengths[1].label}(${topPct(strengths[1])})도 평균 이상입니다.` : ''}`);
    else out.push(`모든 지표가 전체 중간값 부근이거나 그보다 낮아, 뚜렷한 강점보다는 고르게 끌어올릴 여지가 있는 상태입니다. 그중 상대적으로 가장 나은 지표는 ${metrics[0].label}(${topPct(metrics[0])})입니다.`);
    if (gaps.length) out.push(`개선 여지가 가장 큰 지표는 ${gaps[0].label}(${topPct(gaps[0])})입니다.`);
    else out.push('전체 중간값보다 낮은 지표가 없습니다.');
    const gp = groups.find((x) => x.key === 'gradePos');
    if (gp && gp.pct != null) out.push(`같은 학년·포지션(${gp.label}) 안에서 악력은 ${topPct(gp)}입니다.`);
    out.push(metrics.some((m) => m.key === 'baserun') ? '스프린트·베이스러닝·악력은 서로 다른 능력이라 하나의 점수로 합치지 않고 각각 비교했습니다.' : '스프린트와 악력은 서로 다른 능력이라 하나의 점수로 합치지 않고 각각 비교했습니다.');
    return out;
  }

  // 항목마다 score(관련 지표 백분위, 낮을수록 먼저) — '강점 유지' 항목은 100 이상이라 뒤로 간다
  function priorityItems(valid, lossSum, groups, baserun) {
    const items = [];
    const behind = valid.filter((s) => s.timeGap > 0.005).sort((a, b) => b.timeGap - a.timeGap);
    if (valid.length) {
      if (behind.length) {
        const w = behind[0];
        const half = Math.max(0.01, w.timeGap / 2);
        items.push({
          score: w.pct ?? 50,
          area: 'sprint',
          title: `${SEGMENTS.find((x) => x.key === w.key).name} 우선 개선`,
          text: `TOP 10 대비 늦어진 시간의 ${w.share}%가 이 구간에서 생겼습니다.${behind[1] ? ` 다음 우선순위는 ${behind[1].label} 구간입니다.` : ''}`,
          tips: TIPS[w.key],
          target: `다음 측정 목표: ${w.label} 구간 시간 약 ${half.toFixed(2)}초 단축 (TOP 10 평균과의 격차 절반)`,
        });
      } else {
        items.push({
          score: 150,
          area: 'sprint',
          title: '스프린트 강점 유지',
          text: '모든 비교 구간에서 TOP 10 평균 수준 이상입니다. 현재 속도를 유지하면서 컨디션에 따른 편차를 줄이는 데 초점을 둡니다.',
          tips: TIPS.s3.slice(0, 2),
          target: '다음 측정 목표: 구간별 속도를 현재 수준 이상으로 유지',
        });
      }
    }
    const all = groups[0];
    if (all && all.pct != null) {
      const ref = groups.find((x) => x.key === 'grade' && x.pct != null) ?? all;
      if (all.pct >= 75) {
        items.push({ score: 100 + all.pct, area: 'grip', title: '악력 강점 유지', text: '전체 상위권 악력입니다. 시즌 중에도 떨어지지 않도록 주 1~2회 유지 훈련을 권장합니다.', tips: ['데드 행(철봉 매달리기)·파머스 워크로 유지', '손목·전완 스트레칭으로 과사용 관리'], target: '다음 측정 목표: 현재 순위권 유지' });
      } else {
        const gapKg = ref.diffMedian < 0 ? Math.abs(ref.diffMedian) : Math.max(0.1, Math.abs(ref.diffTop10pct));
        const goal = ref.diffMedian < 0 ? `${ref.label} 중앙값까지 +${gapKg.toFixed(1)}kg` : `${ref.label} 상위 10% 기준까지 +${gapKg.toFixed(1)}kg`;
        items.push({ score: all.pct, area: 'grip', title: all.pct < 40 ? '악력 보강 우선' : '악력 보강', text: `${ref.label} 비교에서 ${ref.diffMedian < 0 ? '중앙값보다 낮아' : '중앙값보다는 높지만 상위권과 차이가 있어'} 전완·손 근력 보강이 도움이 됩니다.`, tips: ['그립 트레이너·수건 비틀기로 손 근력 보강', '파머스 워크·데드 행 주 2~3회', '리스트 컬·리버스 컬로 전완 강화'], target: `다음 측정 목표: ${goal}` });
      }
    }
    if (baserun?.available && baserun.total.pct != null) {
      const t = baserun.total;
      const ref = baserun.groups.find((x) => x.key === 'grade' && x.pct != null) ?? baserun.groups[0];
      if (t.pct < 60) {
        const turnWeak = baserun.turn && baserun.turn.pct < 40;
        const gap = ref.diffMedian > 0 ? ref.diffMedian : Math.max(0.01, ref.diffTop10pct);
        const goal = ref.diffMedian > 0 ? `${ref.label} 중앙값까지 약 ${gap.toFixed(2)}초 단축` : `${ref.label} 상위 10% 기준까지 약 ${gap.toFixed(2)}초 단축`;
        items.push({
          score: t.pct,
          area: 'baserun',
          title: turnWeak ? '베이스러닝 1루 회전·재가속 개선' : '베이스러닝 기록 단축',
          text: `2루 기록이 ${ref.label} 비교에서 ${ref.diffMedian > 0 ? '중앙값보다 느려' : '중앙값보다는 빠르지만 상위권과 차이가 있어'} 개선 여지가 있습니다.${turnWeak ? ' 직선 55M보다 늘어난 시간이 큰 편이라 1루 라운딩 동작을 먼저 점검합니다.' : ''}`,
          tips: turnWeak ? TIPS.b2 : [TIPS.b1[0], TIPS.b1[1], TIPS.b2[0]],
          target: `다음 측정 목표: 2루 기록 ${goal}`,
        });
      } else {
        items.push({
          score: 100 + t.pct,
          area: 'baserun',
          title: '베이스러닝 강점 유지',
          text: `2루 기록이 베이스러닝 측정 선수 중 상위권입니다(${topPct(t)}). 1루 라운딩 동작을 꾸준히 반복해 기록 편차를 줄입니다.`,
          tips: TIPS.b2.slice(0, 2),
          target: '다음 측정 목표: 2루 기록 현재 순위권 유지',
        });
      }
    }    items.sort((a, b) => a.score - b.score);
    return { items, note: '측정 데이터만으로 부상 위험·기술적 결함·경기력을 진단하지 않습니다. 훈련 방향은 참고용이며 지도자와 상의해 적용하세요.' };
  }

  function verdictText({ valid, lossSum, inTop10, groups, metrics, sprintOk, hasGrip, baserun, sprintGroups }) {
    const out = [];
    const best = metrics[0];
    const behind = valid.filter((s) => s.timeGap > 0.005).sort((a, b) => b.timeGap - a.timeGap);
    if (best && best.pct >= 75) out.push(`${josa(best.label, '이', '가')} 전체 측정 선수 대비 확실한 강점인 선수입니다${inTop10 ? '(55M 전체 TOP 10)' : ''}.`);
    else if (best && best.pct >= 60) out.push(`${josa(best.label, '이', '가')} 전체 평균보다 앞서는 상대적 강점입니다${inTop10 ? '(55M 전체 TOP 10)' : ''}.`);
    else if (inTop10) out.push('55M 기록 전체 TOP 10에 든 스프린트형 선수입니다.');
    else if (best) out.push(`측정 지표 가운데 ${josa(best.label, '이', '가')} 상대적으로 가장 경쟁력 있는 항목입니다.`);
    const sg = sprintGroups.filter((x) => x.pct != null).map((x) => `${x.label} ${topPct(x)}`);
    if (sg.length) out.push(`55M 스프린트 기록은 ${sg.join(', ')}입니다.`);
    if (sprintOk) {
      if (behind.length) out.push(`스프린트는 ${behind[0].label} 구간에서 TOP 10과의 격차가 가장 크게 벌어져, 이 구간이 기록 단축의 핵심입니다.`);
      else out.push('스프린트는 전 구간에서 TOP 10 평균 이상의 속도를 보여 구간별 약점이 드러나지 않았습니다.');
    } else out.push('스프린트 구간 기록이 없어 스프린트 특성은 판단을 유보합니다.');
    if (baserun?.available && baserun.total.pct != null) {
      const parts = baserun.groups.filter((x) => x.pct != null).map((x) => `${x.label} ${topPct(x)}`);
      out.push(`베이스러닝 2루 기록은 ${parts.join(', ')}입니다${baserun.inTop10 ? '(베이스러닝 TOP 10)' : ''}.`);
    }
    if (hasGrip) {
      const parts = groups.filter((x) => x.pct != null).map((x) => `${x.label} ${topPct(x)}`);
      if (parts.length) out.push(`악력은 ${parts.join(', ')}입니다.`);
      if (groups.some((x) => x.level === 'limited' && !x.reason)) out.push('비교 인원이 적은 그룹은 판단을 유보했습니다.');
    } else out.push('악력 기록이 없어 근력 특성은 판단을 유보합니다.');
    return out;
  }
}
