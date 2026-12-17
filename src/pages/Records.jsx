import { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../lib/data.jsx';
import { RECORD_EVENTS, filterPlayers, sortPlayers } from '../lib/records.js';
import { provinceLabel } from '../lib/regions.js';
import SearchBar from '../components/SearchBar.jsx';
import RecordList from '../components/RecordList.jsx';
import EmptyState from '../components/EmptyState.jsx';
import UpdatedAt from '../components/UpdatedAt.jsx';
import PageBanner from '../components/PageBanner.jsx';
import { trackFilter, trackSearch } from '../lib/analytics.js';

const PAGE = 30;
const SORTS = [
  { key: 'fastest', label: '빠른 기록순' },
  { key: 'slowest', label: '느린 기록순' },
  { key: 'name', label: '이름순' },
  { key: 'school', label: '학교순' },
];

function Chip({ pressed, onClick, children }) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}

export default function Records() {
  const { players, schools, schoolsById } = useData();
  const [params, setParams] = useSearchParams();
  const [limit, setLimit] = useState(PAGE);

  const q = params.get('q') ?? '';
  const province = params.get('region') ?? '';
  const position = params.get('position') ?? '';
  const school = params.get('school') ?? '';
  const grade = params.get('grade') ?? '';
  const sort = SORTS.some((s) => s.key === params.get('sort')) ? params.get('sort') : 'fastest';

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'region') next.delete('school');
    setParams(next, { replace: true });
    if (key !== 'q' && value) trackFilter(key, value);
  };

  useEffect(() => setLimit(PAGE), [q, province, position, school, grade, sort]);

  // 검색 1회 = 입력을 1.5초 멈춘 시점. 검색어 원문은 기록하지 않고,
  // 2글자 이상이고 공개된 선수 1~3명과 이름이 맞을 때만 그 선수(이름 · 학교, 사이트에 공개된 정보)를 '선수 검색'으로 기록
  useEffect(() => {
    const needle = q.replace(/\s+/g, '').toLowerCase();
    if (!needle) return undefined;
    const t = setTimeout(() => {
      trackSearch('records');
      if (needle.length < 2) return;
      const hits = players.filter((p) => p.name.replace(/\s+/g, '').toLowerCase().includes(needle));
      if (hits.length >= 1 && hits.length <= 3) hits.forEach((p) => trackFilter('player', `${p.name} · ${schoolsById[p.schoolId]?.name || ''}`));
    }, 1500);
    return () => clearTimeout(t);
  }, [q, players, schoolsById]);

  const provinces = useMemo(() => [...new Set(schools.map((s) => s.province))], [schools]);
  const positions = useMemo(() => [...new Set(players.map((p) => p.position).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko')), [players]);
  // (2026-12-17) 학년 필터 — 공개 선수에 있는 학년만
  const grades = useMemo(() => [...new Set(players.map((p) => String(p.grade ?? '')).filter((g) => /^[1-3]$/.test(g)))].sort(), [players]);
  const schoolOptions = useMemo(
    () => schools.filter((s) => !province || s.province === province).sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    [schools, province],
  );

  const results = useMemo(() => {
    const filtered = filterPlayers(players, { q, province, position, school, grade }, schoolsById);
    return sortPlayers(filtered, sort, RECORD_EVENTS.map((e) => e.key), schoolsById);
  }, [players, q, province, position, school, grade, sort, schoolsById]);

  const activeFilters = Boolean(q || province || position || school || grade);

  return (
    <>
      <PageBanner title="선수 기록" short="55M 직선 스프린트 기록 검색">55M 직선 스프린트 기록 | 이름 검색과 지역·학교·학년·포지션 필터를 함께 사용할 수 있습니다.</PageBanner>
      <section className="container records-top">
        <UpdatedAt />
      </section>

      <section className={`container records-main${activeFilters ? '' : ' is-idle'}`} aria-label="전체 선수 기록">
        <SearchBar
          id="records-search"
          value={q}
          onChange={(v) => update('q', v)}
          label="선수명 검색"
          placeholder="선수명으로 검색"
        />

        {/* 모바일: 지역·학교·학년·포지션 선택 카드 (휴대폰 기본 선택창) — PC 는 아래 칩 필터 */}
        <div className="pick" role="group" aria-label="기록 필터">
          {[
            { k: 'region', label: '지역', value: province, all: '전체', opts: provinces.map((v) => [v, provinceLabel(v)]) },
            { k: 'school', label: '학교', value: school, all: '전체 학교', opts: schoolOptions.map((s) => [s.id, s.name]) },
            { k: 'grade', label: '학년', value: grade, all: '전체', opts: grades.map((v) => [v, `${v}학년`]) },
            { k: 'position', label: '포지션', value: position, all: '전체', opts: positions.map((v) => [v, v]) },
          ].map((row) => {
            const cur = row.opts.find(([v]) => v === row.value);
            return (
              <label key={row.k} className={`pick-row${cur ? ' on' : ''}`}>
                <span className="pick-label">{row.label}</span>
                <span className="pick-val" aria-hidden="true">
                  <b>{cur ? cur[1] : row.all}</b>
                  <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" /></svg>
                </span>
                <select value={row.value} onChange={(e) => update(row.k, e.target.value)} aria-label={`${row.label} 선택`}>
                  <option value="">{row.all}</option>
                  {row.opts.map(([v, t]) => (
                    <option key={v} value={v}>{t}</option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>

        <div className="filters glass mt-16" role="group" aria-label="기록 필터">          <div className="filter-row">
            <span className="filter-label" id="f-region">지역</span>
            <div className="chips scroll-x" role="group" aria-labelledby="f-region">
              <Chip pressed={!province} onClick={() => update('region', '')}>전체</Chip>
              {provinces.map((k) => (
                <Chip key={k} pressed={province === k} onClick={() => update('region', province === k ? '' : k)}>
                  {provinceLabel(k)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="filter-row">
            <label className="filter-label" htmlFor="f-school">학교</label>
            <div>
              <select id="f-school" className="select" value={school} onChange={(e) => update('school', e.target.value)}>
                <option value="">전체 학교</option>
                {schoolOptions.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="filter-row">
            <span className="filter-label" id="f-grade">학년</span>
            <div className="chips scroll-x" role="group" aria-labelledby="f-grade">
              <Chip pressed={!grade} onClick={() => update('grade', '')}>전체</Chip>
              {grades.map((g) => (
                <Chip key={g} pressed={grade === g} onClick={() => update('grade', grade === g ? '' : g)}>{g}학년</Chip>
              ))}
            </div>
          </div>
          <div className="filter-row">
            <span className="filter-label" id="f-pos">포지션</span>
            <div className="chips scroll-x" role="group" aria-labelledby="f-pos">
              <Chip pressed={!position} onClick={() => update('position', '')}>전체</Chip>
              {positions.map((p) => (
                <Chip key={p} pressed={position === p} onClick={() => update('position', position === p ? '' : p)}>{p}</Chip>
              ))}
              {!positions.length && <span className="muted small" style={{ paddingTop: 8 }}>기록 공개 후 표시됩니다</span>}
            </div>
          </div>
        </div>

        <div className="toolbar">
          <div>
            <span className="result-count" aria-live="polite">
              {!players.length ? '공개 기록 없음' : activeFilters ? `검색 결과 ${results.length}명` : '검색 전'}
            </span>
            {activeFilters && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 12 }} onClick={() => setParams({}, { replace: true })}>
                필터 초기화
              </button>
            )}
          </div>
          <div className="sort">
            <label htmlFor="f-sort" className="sr-only">정렬</label>
            <select id="f-sort" className="select" value={sort} onChange={(e) => update('sort', e.target.value === 'fastest' ? '' : e.target.value)}>
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* 공개 기준 안내: 검색 결과 바로 아래 */}
        <div className="notice notice-strong notice-compact" role="note">
          <span className="i" aria-hidden="true">!</span>
          <span>
            <strong>학교별 상위 5명의 기록만 공개됩니다.</strong>
            <span className="muted"> (55M 직선 스프린트 기록 기준)</span>
          </span>
        </div>

        <div className="notice notice-strong notice-compact grip-note" role="note" style={{ marginBottom: 16 }}>
          <span className="i" aria-hidden="true">i</span>
          <span>악력은 덕수고 측정부터 실시해 해당 학교만 표시됩니다. 측정되지 않은 기록은 —로 표시합니다.</span>
        </div>

        {!players.length ? (
          <EmptyState
            title="공개된 선수 기록이 아직 없습니다"
            icon="⏱"
            actions={<Link className="btn btn-ghost btn-sm" to="/schools">참가 학교 보기</Link>}
          >
            측정이 완료되고 운영팀 검수를 거친 기록이 순차적으로 공개됩니다.
          </EmptyState>
        ) : !activeFilters ? (
          // 검색 전에는 목록을 보여주지 않음 — 선수명 검색 또는 지역·학교·포지션 선택 시 표시
          <EmptyState title="선수명을 검색해 주세요" icon="⌕">
            선수명을 입력하거나 지역·학교·학년·포지션을 선택하면 기록이 표시됩니다.
          </EmptyState>
        ) : !results.length ? (
          <EmptyState
            title="조건에 맞는 선수가 없습니다"
            icon="?"
            actions={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setParams({}, { replace: true })}>필터 초기화</button>}
          >
            검색어 철자를 확인하거나 필터를 줄여보세요.
          </EmptyState>
        ) : (
          <>
            <RecordList players={results.slice(0, limit)} schoolsById={schoolsById} />
            {results.length > limit && (
              <div className="load-more">
                <button type="button" className="btn btn-ghost" onClick={() => setLimit((l) => l + PAGE)}>
                  더 보기 ({results.length - limit}명 남음)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
