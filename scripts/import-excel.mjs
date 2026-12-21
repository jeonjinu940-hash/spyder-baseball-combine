// 운영 기록 엑셀 → src/data/players.json (학교별 55M 상위 5명만 공개)
//
//   미리보기·검증:  npm run import -- "(SPYDER) 베이스볼컴바인 기록 (10.28).xlsx"
//   검증 후 반영:   npm run import -- "(SPYDER) 베이스볼컴바인 기록 (10.28).xlsx" --confirm
//   파일을 생략하면 프로젝트 폴더에서 '기록'이 들어간 가장 최근 .xlsx를 사용
//
// 읽는 범위 (그 외 시트·열은 읽지 않음 — 연락처 등 개인정보 보호)
//   · '전체 측정표' 시트: No.·학교·이름·학년·포지션·5m·27m·55m(fin)·1루·2루(fin)·악력
//   · 'SCHEDULE' 시트: 일정(날짜)·학교 열만 → 학교별 측정일
// 공개 데이터에는 학교별 55M 상위 5명의 이름·학교·학년·포지션·5m·27m·55m 기록·악력·교내 순위를 저장하고,
// 실시간 순위용으로 전체 측정 선수 중 종목별 TOP 15(이름·학교·학년·포지션·해당 기록)만 추가 저장한다.
// 검증 오류가 하나라도 있으면 전체 반영을 중단하고 기존 데이터를 그대로 둔다.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import * as XLSX from 'xlsx';

import { ROOT, DATA_DIR } from './paths.mjs';
import { buildMyRecords, findIdsFile } from './my-records.mjs';
const SCHOOLS = join(ROOT, 'src', 'data', 'schools.json');
const PLAYERS = join(ROOT, 'src', 'data', 'players.json');
const HISTORY = join(ROOT, 'src', 'data', 'import-history.json');

const RECORD_SHEET = '전체 측정표';
const SCHEDULE_SHEET = 'SCHEDULE';
const TOP_N = 5; // 학교별 공개 인원 (선수 기록 탭·상세)
const RANK_LIMIT = 15; // 실시간 순위 보드별 인원

// 실시간 순위: 전체 측정 선수 기준. 상위 5명 밖 선수는 순위에만 노출되고 상세 페이지 링크(playerId)는 없음
// (2026-12-17) 27M·5M 구간 보드 제외, 55M 베이스러닝(2루 도착 기록) 보드 추가
const RANK_BOARDS = [
  { key: 'sprint', field: 'm55', lower: true },
  { key: 'baserun', field: 'b2', lower: true },
  { key: 'grip', field: 'grip', lower: false },
];

// 베이스러닝 기록으로 쓸 수 있는지 (1루 ≥ 2루 같은 확인 필요 기록은 제외)
const validBase = (p) => p.b2 != null && (p.b1 == null || p.b1 < p.b2);

// 헤더 이름 → 키 (공백 무시)
const COLUMNS = {
  학교: 'school',
  이름: 'name',
  학년: 'grade',
  포지션: 'position',
  '5m': 'm5',
  '27m': 'm27',
  '55m(fin)': 'm55',
  // 55M 베이스러닝(홈→1루→2루, 누적 시간): (2026-12-17부터) 실시간 순위·선수 상세에도 공개
  '1루': 'b1',
  '2루(fin)': 'b2',
  악력: 'grip',
};
const REQUIRED = ['school', 'name', 'm55'];

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const clean = (v) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
const isBlank = (v) => ['', '-', '–', '—'].includes(clean(v));

function pickFile(arg) {
  if (arg) return existsSync(arg) ? arg : join(DATA_DIR, arg);
  const candidates = [...new Set([ROOT, join(ROOT, 'imports'), DATA_DIR])]
    .filter(existsSync)
    .flatMap((d) => readdirSync(d).filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$') && f.includes('기록') && !/아이디/.test(f)).map((f) => join(d, f)));
  candidates.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return candidates[0];
}

function parseNumber(v, label, err) {
  if (isBlank(v)) return null;
  const n = Number(clean(v));
  if (!Number.isFinite(n)) return err(`${label}: 숫자가 아님 "${clean(v)}"`), null;
  if (n <= 0) return err(`${label}: 0 이하 값 ${n}`), null;
  return Math.round(n * 1000) / 1000;
}

// 포지션 표기 정리: '외야수 / 투수'처럼 두 개면 앞의 포지션만 사용
function normPosition(v) {
  if (!v) return null;
  return v.split('/')[0].trim() || null;
}
const normKey = (s) => clean(s).replace(/\s+/g, '');

// 학교 시트(시트 이름 = 학교명)의 이름 → 포지션. 이름·포지션 열만 읽는다
const sheetPosCache = new Map();
function schoolSheetPositions(wb, ...sheetNames) {
  const sheet = sheetNames.find((n) => wb.Sheets[n]);
  if (!sheet) return {};
  if (sheetPosCache.has(sheet)) return sheetPosCache.get(sheet);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: null, raw: false });
  const out = {};
  const h = rows.findIndex((r) => r.map(clean).includes('이름') && r.map(clean).includes('포지션'));
  if (h >= 0) {
    const ni = rows[h].map(clean).indexOf('이름');
    const pi = rows[h].map(clean).indexOf('포지션');
    for (const r of rows.slice(h + 1)) {
      const n = normKey(r[ni]);
      const p = normPosition(clean(r[pi]));
      if (n && p && !(n in out)) out[n] = p;
    }
  }
  sheetPosCache.set(sheet, out);
  return out;
}

// 학교 시트의 악력 (이름 → kg). '전체 측정표' 악력 칸이 비어 있거나 0인 학교(성남고·경기상고·서울고·휘문고 등)는
// 학교 시트에만 악력이 적혀 있어 여기서 보충한다. 같은 이름이 두 번 나오면(동명이인) 보충하지 않는다.
const sheetGripCache = new Map();
function schoolSheetGrips(wb, ...sheetNames) {
  const sheet = sheetNames.find((n) => wb.Sheets[n]);
  if (!sheet) return {};
  if (sheetGripCache.has(sheet)) return sheetGripCache.get(sheet);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: null, raw: true });
  const out = {};
  const dup = new Set();
  const h = rows.findIndex((r) => r.map(clean).includes('이름') && r.map(clean).includes('악력'));
  if (h >= 0) {
    const ni = rows[h].map(clean).indexOf('이름');
    const gi = rows[h].map(clean).indexOf('악력');
    for (const r of rows.slice(h + 1)) {
      const n = normKey(r[ni]);
      if (!n) continue;
      if (n in out || dup.has(n)) { dup.add(n); delete out[n]; continue; }
      const v = typeof r[gi] === 'number' ? r[gi] : Number(clean(r[gi]));
      if (Number.isFinite(v) && v > 0) out[n] = Math.round(v * 1000) / 1000;
    }
  }
  sheetGripCache.set(sheet, out);
  return out;
}

// 파일 이름의 (10.28) → 2026-10-28 (시즌 연도 기준)
function dateFromFilename(file, season) {
  const m = basename(file).match(/\((\d{1,2})\.(\d{1,2})\)/);
  return m ? `${season}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
}

// SCHEDULE: 한 행에서 '10/6 (화)' 같은 날짜 칸과 학교명 칸만 읽는다 (시간·연락처 등은 읽지 않음)
// → { 학교ID: { date: '2026-10-06', weekday: '화' } }
function readSchedule(wb, schools, season) {
  const ws = wb.Sheets[SCHEDULE_SHEET];
  const out = {};
  if (!ws) return out;
  for (const row of XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: false })) {
    const cells = row.map(clean);
    const dateCell = cells.find((c) => /^\d{1,2}\/\d{1,2}/.test(c));
    const school = schools.find((s) => [s.name, ...(s.aliases ?? [])].some((n) => cells.includes(n)));
    if (!dateCell || !school) continue;
    const [, mo, d] = dateCell.match(/^(\d{1,2})\/(\d{1,2})/);
    const weekday = dateCell.match(/\(([월화수목금토일])\)/)?.[1] ?? null;
    out[school.id] = { date: `${season}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`, weekday };
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const confirm = args.includes('--confirm');
  const file = pickFile(args.find((a) => !a.startsWith('--')));
  if (!file || !existsSync(file)) {
    console.error('기록 엑셀 파일을 찾을 수 없습니다. 사용법: npm run import -- "<파일.xlsx>" [--confirm]');
    process.exit(1);
  }
  if (extname(file).toLowerCase() !== '.xlsx') {
    console.error('지원 형식: .xlsx');
    process.exit(1);
  }

  const { season, schools, rankOnly = [] } = readJson(SCHOOLS);
  // 순위·나의 기록에만 넣는 학교(참가 학교 목록·지도·선수 기록 제외)
  const rankOnlyByName = Object.fromEntries(rankOnly.map((s) => [s.name, s]));
  const rankOnlyCount = {};
  const positionFixes = [];
  const gripFills = {}; // 학교 시트에서 보충한 악력 수
  const gripDiffs = [];
  const byName = Object.fromEntries(schools.flatMap((s) => [s.name, ...(s.aliases ?? [])].map((n) => [n, s])));
  const wb = XLSX.read(readFileSync(file), { type: 'buffer' });
  const ws = wb.Sheets[RECORD_SHEET];
  if (!ws) {
    console.error(`✖ '${RECORD_SHEET}' 시트가 없습니다. 시트 목록: ${wb.SheetNames.join(', ')}`);
    process.exit(1);
  }

  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: false });
  // 헤더 행: '학교'와 '이름'이 모두 있는 첫 행. 같은 이름의 열이 여러 개면(오른쪽 TOP 15 표) 가장 왼쪽 것만 사용
  const headerIdx = rows.findIndex((r) => r.map(clean).includes('학교') && r.map(clean).includes('이름'));
  if (headerIdx < 0) {
    console.error(`✖ '${RECORD_SHEET}'에서 헤더(학교·이름) 행을 찾을 수 없습니다.`);
    process.exit(1);
  }
  const col = {};
  rows[headerIdx].forEach((h, i) => {
    const key = COLUMNS[clean(h)];
    if (key && col[key] == null) col[key] = i;
  });
  const missing = REQUIRED.filter((k) => col[k] == null);
  if (missing.length) {
    const names = Object.entries(COLUMNS).filter(([, k]) => missing.includes(k)).map(([h]) => h);
    console.error(`✖ 필수 열 누락: ${names.join(', ')}`);
    process.exit(1);
  }

  const errors = [];
  const seq = {}; // 학교별 측정 순번
  const measured = []; // 전체 측정 선수 (메모리에서만 사용, 저장하지 않음)
  const baseWarn = []; // 베이스러닝 1루 ≥ 2루 (기록 확인 필요)

  rows.slice(headerIdx + 1).forEach((r, k) => {
    const line = headerIdx + k + 2; // 엑셀 행 번호
    const schoolName = clean(r[col.school]);
    const name = clean(r[col.name]);
    if (!schoolName && !name) return; // 빈 행
    const err = (msg) => errors.push(`${line}행 (${schoolName || '?'} ${name || '?'}): ${msg}`);
    if (!schoolName) return err('학교 누락');
    if (!name) return err('이름 누락');
    const ro = rankOnlyByName[schoolName];
    const school = byName[schoolName] ?? ro;
    if (!school) return err(`참가 학교 목록에 없는 학교 "${schoolName}"`);

    const p = {
      line,
      schoolId: school.id,
      name,
      grade: clean(r[col.grade]) || null,
      position: normPosition(clean(r[col.position]) || null),
      m5: col.m5 != null ? parseNumber(r[col.m5], '5m', err) : null,
      m27: col.m27 != null ? parseNumber(r[col.m27], '27m', err) : null,
      m55: parseNumber(r[col.m55], '55m', err),
      grip: col.grip != null ? parseNumber(r[col.grip], '악력', err) : null,
      b1: col.b1 != null ? parseNumber(r[col.b1], '1루', err) : null,
      b2: col.b2 != null ? parseNumber(r[col.b2], '2루', err) : null,
    };
    if (p.b1 != null && p.b2 != null && p.b1 >= p.b2) baseWarn.push(`${schoolName} ${name} ${line}행: 1루 ${p.b1} ≥ 2루 ${p.b2}`);
    // '전체 측정표'에 '야수'로만 적힌 선수는 학교 시트의 세부 포지션(내야수·외야수·포수)을 사용
    if (p.position === '야수') {
      const detail = schoolSheetPositions(wb, school.name, schoolName)[normKey(name)];
      if (detail && detail !== '야수') {
        positionFixes.push(`${school.name} ${name}: 야수 → ${detail}`);
        p.position = detail;
      }
    }
    // 악력: '전체 측정표'가 비어 있으면 학교 시트 값으로 보충, 둘 다 있는데 다르면 알림(전체 측정표 우선)
    const sheetGrip = schoolSheetGrips(wb, school.name, schoolName)[normKey(name)];
    if (p.grip == null && sheetGrip != null) {
      p.grip = sheetGrip;
      gripFills[school.name] = (gripFills[school.name] ?? 0) + 1;
    } else if (p.grip != null && sheetGrip != null && Math.abs(p.grip - sheetGrip) > 0.05) {
      gripDiffs.push(`${school.name} ${line}행: 전체 측정표 ${p.grip} ≠ 학교 시트 ${sheetGrip}`);
    }
    if (ro) {
      // 순위 전용 학교: 참가 학교 집계(seq)에 넣지 않음. gripOnly면 악력만 사용
      rankOnlyCount[ro.name] = (rankOnlyCount[ro.name] ?? 0) + 1;
      p.seq = rankOnlyCount[ro.name];
      p.rankOnly = true;
      if (ro.gripOnly) p.m5 = p.m27 = p.m55 = p.b1 = p.b2 = null;
    } else {
      seq[school.id] = (seq[school.id] ?? 0) + 1;
      p.seq = seq[school.id];
    }
    measured.push(p);
  });

  console.log(`\n파일: ${basename(file)}  ·  측정 선수 ${measured.length}명 · 학교 ${Object.keys(seq).length}곳`);
  console.log(`  베이스러닝(1루·2루) 기록: ${measured.filter(validBase).length}명 — 실시간 순위·선수 상세·나의 기록·AI 분석 리포트`);
  if (baseWarn.length) console.log(`  ⚠ 베이스러닝 기록 확인 필요 ${baseWarn.length}건 (분석에서 제외): ${baseWarn.join(' / ')}`);
  for (const [s, n] of Object.entries(rankOnlyCount)) {
    const gripOnly = rankOnly.find((x) => x.name === s)?.gripOnly;
    console.log(`  순위 전용 학교: ${s} ${n}명 — 참가 학교·선수 기록 제외, 실시간 순위·나의 기록에${gripOnly ? ' 악력만' : ''} 반영`);
  }
  if (Object.keys(gripFills).length) console.log(`  악력 보충 (전체 측정표 비어 있음 → 학교 시트): ${Object.entries(gripFills).map(([s, n]) => `${s} ${n}명`).join(' · ')}`);
  if (gripDiffs.length) console.log(`  ⚠ 악력 불일치 ${gripDiffs.length}건 (전체 측정표 값 사용): ${gripDiffs.join(' / ')}`);
  if (positionFixes.length) console.log(`  포지션 보정 ${positionFixes.length}명 (학교 시트 기준): ${positionFixes.join(', ')}`);

  if (errors.length) {
    console.error(`\n✖ 검증 실패: 오류 ${errors.length}건 — 기존 공개 데이터는 변경되지 않았습니다.\n`);
    errors.slice(0, 200).forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }

  // 베이스러닝 전체 순위 (2루 기록, 동기록 = 같은 순위) — 공개 선수 상세에 표시
  const baseRankOf = new Map();
  const runners = measured.filter(validBase).sort((a, c) => a.b2 - c.b2);
  const baseCount = runners.length;
  runners.forEach((p, i) => {
    const prev = runners[i - 1];
    baseRankOf.set(p, prev && prev.b2 === p.b2 ? baseRankOf.get(prev) : i + 1);
  });

  // (2026-12-21) 스프린트(55M)·악력 전체 순위 — 선수 상세 카드에 표시 (동기록 = 같은 순위)
  const rankOf = (list, getV, lower) => {
    const sorted = list.filter((p) => getV(p) != null).sort((a, c) => (lower ? getV(a) - getV(c) : getV(c) - getV(a)));
    const m = new Map();
    sorted.forEach((p, i) => { const prev = sorted[i - 1]; m.set(p, prev && getV(prev) === getV(p) ? m.get(prev) : i + 1); });
    return { m, count: sorted.length };
  };
  const sprintRk = rankOf(measured, (p) => p.m55, true);
  const gripRk = rankOf(measured, (p) => p.grip, false);

  // 학교별 55M 상위 5명 (동기록 시 27m → 5m → 측정 순번 순)
  const schedule = readSchedule(wb, [...schools, ...rankOnly], season);
  const warnings = [];
  const players = [];
  const measuredSchools = [];
  for (const school of schools.filter((s) => seq[s.id])) {
    const list = measured.filter((p) => p.schoolId === school.id);
    const ranked = list
      .filter((p) => p.m55 != null)
      .sort((a, b) => a.m55 - b.m55 || (a.m27 ?? 99) - (b.m27 ?? 99) || (a.m5 ?? 99) - (b.m5 ?? 99) || a.seq - b.seq);
    const top = ranked.slice(0, TOP_N);
    const cut = ranked[TOP_N - 1];
    const next = ranked[TOP_N];
    if (cut && next && cut.m55 === next.m55) warnings.push(`${school.name}: 5위와 6위 55m 동기록(${cut.m55}) — 27m 기록으로 구분`);
    if (!schedule[school.id]) warnings.push(`${school.name}: SCHEDULE 시트에서 측정일을 찾지 못함`);
    const gripMeasured = list.some((p) => p.grip != null);

    measuredSchools.push({
      schoolId: school.id,
      measuredAt: schedule[school.id]?.date ?? null,
      measuredWeekday: schedule[school.id]?.weekday ?? null,
      measuredCount: list.length,
      gripMeasured,
    });
    top.forEach((p, i) =>
      players.push({
        id: `${school.id}-${p.seq}`,
        name: p.name,
        schoolId: school.id,
        grade: p.grade,
        position: p.position,
        measuredAt: schedule[school.id]?.date ?? null,
        measuredWeekday: schedule[school.id]?.weekday ?? null,
        schoolRank: i + 1,
        // 직선 스프린트 구간 기록(5m·27m)과 55m 최종 기록, 악력
        records: {
          split5: p.m5,
          split27: p.m27,
          sprint: p.m55,
          grip: gripMeasured ? p.grip : null,
          // 55M 베이스러닝: 1루 누적·2루 도착 기록
          base1: validBase(p) ? p.b1 : null,
          base2: validBase(p) ? p.b2 : null,
        },
        ...(sprintRk.m.has(p) ? { sprintRank: sprintRk.m.get(p), sprintCount: sprintRk.count } : {}),
        ...(gripMeasured && gripRk.m.has(p) ? { gripRank: gripRk.m.get(p), gripCount: gripRk.count } : {}),
        ...(validBase(p) ? { baseRank: baseRankOf.get(p), baseCount } : {}),
      }),
    );
  }

  // 실시간 순위 (전체 측정 선수 기준, 동기록 = 같은 순위)
  const publishedIds = new Set(players.map((p) => p.id));
  const rankings = {};
  for (const b of RANK_BOARDS) {
    const list = measured
      .filter((p) => p[b.field] != null && (b.key !== 'baserun' || validBase(p)))
      .sort((a, c) => (a[b.field] - c[b.field]) * (b.lower ? 1 : -1) || a.name.localeCompare(c.name, 'ko'));
    let prevValue = null;
    let rank = 0;
    rankings[b.key] = list
      .map((p, i) => {
        if (p[b.field] !== prevValue) rank = i + 1;
        prevValue = p[b.field];
        const id = `${p.schoolId}-${p.seq}`;
        return {
          rank,
          value: p[b.field],
          name: p.name,
          schoolId: p.schoolId,
          // 순위 전용 학교는 참가 학교 목록에 없으므로 학교명을 함께 저장
          ...(p.rankOnly ? { schoolName: rankOnly.find((s) => s.id === p.schoolId).name } : {}),
          grade: p.grade,
          position: p.position,
          playerId: publishedIds.has(id) ? id : null,
        };
      })
      .filter((r) => r.rank <= RANK_LIMIT);
  }
  const rankOnlyPlayers = new Set(Object.values(rankings).flat().filter((r) => !r.playerId).map((r) => `${r.schoolId}:${r.name}`));
  console.log(`  실시간 순위: 보드 ${RANK_BOARDS.length}개 × TOP ${RANK_LIMIT} (상위 5명 밖 선수 ${rankOnlyPlayers.size}명은 순위에만 표시)`);

  warnings.forEach((w) => console.log(`  ⚠ ${w}`));
  console.log(`\n✔ 검증 통과 — 공개 대상: ${measuredSchools.length}개 학교 × 상위 ${TOP_N}명 = ${players.length}명`);
  console.table(
    measuredSchools.map((m) => ({
      학교: schools.find((s) => s.id === m.schoolId).name,
      측정일: m.measuredAt ?? '—',
      측정인원: m.measuredCount,
      악력: m.gripMeasured ? 'O' : '',
      공개: players.filter((p) => p.schoolId === m.schoolId).map((p) => `${p.schoolRank}.${p.name}(${p.records.sprint})`).join(' '),
    })),
  );

  const prev = readJson(PLAYERS);
  const prevIds = new Set(prev.players.map((p) => p.id));
  const added = players.filter((p) => !prevIds.has(p.id)).length;
  const removed = prev.players.filter((p) => !players.some((q) => q.id === p.id)).length;
  console.log(`  기존 대비: 신규 ${added} · 제외 ${removed}`);

  // 나의 기록 보기: 아이디 파일이 있으면 전체 측정 선수 개인 기록을 암호화해 생성
  const updatedAt = dateFromFilename(file, season) ?? new Date().toISOString();
  const idsArg = args.includes('--ids') ? args[args.indexOf('--ids') + 1] : null;
  const idsFile = findIdsFile(idsArg);
  if (idsFile && existsSync(idsFile)) {
    const my = buildMyRecords({ measured, schools, rankOnly, schedule, measuredSchools, updatedAt, idsFile, confirm });
    console.log(`\n나의 기록 보기: 아이디 파일 ${my.idsFile} · ${my.idsCount}건 중 ${my.matchedCount}명 연결 (아이디 없는 측정 선수 ${my.noIdCount}명)`);
    {
      const s = my.reportSummary;
      const t = (k) => (s.top10[k] ? `${s.top10[k].speed.toFixed(2)}m/s` : '—');
      const rs = [...my.reports.values()];
      console.log(`  AI 분석 리포트: 전체 측정 선수 ${rs.length}명 생성 (스프린트 분석 ${rs.filter((r) => r.sprint.available).length}명 · 베이스러닝 분석 ${rs.filter((r) => r.baserun.available).length}명 · 악력 분석 ${rs.filter((r) => r.grip.available).length}명) · 55M TOP 10 구간 평균 속도 0–5M ${t('s1')} / 5–27M ${t('s2')} / 27–55M ${t('s3')}`);
      const bad = rs.flatMap((r) => r.sprint.segments.filter((x) => x.reason && x.reason !== '구간 기록 없음')).length;
      if (bad) console.log(`  ⚠ 구간 기록 이상으로 계산에서 뺀 구간 ${bad}개 (0 이하·측정 범위 밖)`);
      // 문장 점검용: REPORT_DUMP=<파일> 이면 리포트 전체를 로컬 파일로 저장 (선수 이름 포함 — 저장소 밖 경로에만)
      if (process.env.REPORT_DUMP) {
        writeFileSync(process.env.REPORT_DUMP, JSON.stringify([...my.reports].map(([p, r]) => ({ name: p.name, school: p.schoolId, grade: p.grade, position: p.position, report: r })), null, 1));
        console.log(`  리포트 점검 파일: ${process.env.REPORT_DUMP}`);
      }
    }
    my.warnings.slice(0, 50).forEach((w) => console.log(`  ⚠ ${w}`));
    if (my.warnings.length > 50) console.log(`  ... 외 ${my.warnings.length - 50}건`);
  } else {
    console.log('\n나의 기록 보기: 아이디 파일 없음 — 기존 개인 기록 파일을 그대로 둡니다.');
  }

  if (!confirm) {
    console.log('\n미리보기만 실행했습니다. 반영하려면 --confirm 을 붙여 다시 실행하세요.');
    return;
  }

  writeFileSync(
    PLAYERS,
    JSON.stringify({ updatedAt, source: basename(file), topN: TOP_N, measuredSchools, players, rankings }, null, 2) + '\n',
  );
  const history = existsSync(HISTORY) ? readJson(HISTORY) : [];
  history.unshift({
    at: new Date().toISOString(),
    file: basename(file),
    updatedAt,
    schools: measuredSchools.length,
    measured: measured.length,
    published: players.length,
  });
  writeFileSync(HISTORY, JSON.stringify(history, null, 2) + '\n');
  console.log(`\n✔ 반영 완료: src/data/players.json (${players.length}명) · 기록 기준일 ${updatedAt}`);
}

main();
