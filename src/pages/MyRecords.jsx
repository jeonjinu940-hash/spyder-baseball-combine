import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SPRINT_COLUMNS, formatGrip, formatMeasured, formatTime, formatDate } from '../lib/records.js';
import { lookupMyRecord } from '../lib/myRecords.js';
import { GRIP_UNIT, RECORD_UNIT } from '../config.js';
import PageBanner from '../components/PageBanner.jsx';
import { trackLookup, trackReportPdf } from '../lib/analytics.js';
import PerformanceReport from '../components/PerformanceReport.jsx';
import ReportDocument from '../components/ReportDocument.jsx';

// 나의 기록 보기: 이름 + 스파이더 온라인몰 아이디가 일치하는 본인 기록만 표시 (전체 측정 선수 대상)
export default function MyRecords() {
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | notfound | error
  const [record, setRecord] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !id.trim()) return;
    setStatus('loading');
    try {
      const r = await lookupMyRecord(name, id);
      if (r) {
        setRecord(r);
        setStatus('idle');
      } else setStatus('notfound');
      trackLookup(r ? 'found' : 'notfound');
    } catch {
      setStatus('error');
      trackLookup('error');
    }
  };


  const reset = () => {
    setRecord(null);
    setName('');
    setId('');
    setStatus('idle');
  };

  return (
    <>
      <PageBanner title="나의 기록 보기" short="이름·온라인몰 아이디로 본인 기록 확인">이름과 스파이더 온라인몰 아이디로 본인의 측정 기록을 확인할 수 있습니다.</PageBanner>

      {/* data-clarity-mask: Clarity 세션 녹화·히트맵에서 이름·아이디·개인 기록을 가림 */}
      <section className="container" data-clarity-mask="True">
        {record ? (
          <MyRecordCard r={record} onReset={reset} />
        ) : (
          <form className="my-login glass card" onSubmit={submit} autoComplete="off">
            <h2>본인 확인</h2>
            <p className="muted small">참가 선수 본인만 조회할 수 있습니다. 입력한 정보는 저장되지 않습니다.</p>
            <label htmlFor="my-name">이름</label>
            <input id="my-name" className="my-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="예) 홍길동" required />
            <label htmlFor="my-id">스파이더 온라인몰 아이디</label>
            <input id="my-id" className="my-input" value={id} onChange={(e) => setId(e.target.value)} placeholder="온라인몰 로그인 아이디" required autoCapitalize="none" spellCheck="false" />
            {status === 'notfound' && (
              <p className="my-error" role="alert">일치하는 기록이 없습니다. 이름과 아이디를 다시 확인해 주세요.</p>
            )}
            {status === 'error' && <p className="my-error" role="alert">조회 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.</p>}
            <button type="submit" className="btn btn-primary" disabled={status === 'loading'}>
              {status === 'loading' ? '확인 중…' : '내 기록 보기'}
            </button>
          </form>
        )}
      </section>
    </>
  );
}

function MyRecordCard({ r, onReset }) {
  const grip = typeof r.records.grip === 'number' ? r.records.grip : null;
  const base2 = typeof r.records.base2 === 'number' ? r.records.base2 : null;
  // PDF: 누르면 A4 리포트 문서(ReportDocument)를 화면 밖에 잠깐 그려 캡처한 뒤 지운다
  const docRef = useRef(null);
  const runheadRef = useRef(null);
  const [pdfState, setPdfState] = useState('idle'); // idle | busy | error
  useEffect(() => {
    if (pdfState !== 'busy') return;
    let alive = true;
    (async () => {
      try {
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const { downloadReportPdf } = await import('../lib/reportPdf.js');
        await downloadReportPdf(docRef.current, runheadRef.current, `SPYDER_COMBINE_AI_REPORT_${r.name}.pdf`);
        if (alive) setPdfState('idle');
        trackReportPdf('ok');
      } catch {
        if (alive) setPdfState('error');
        trackReportPdf('error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [pdfState, r.name]);
  const downloadPdf = () => setPdfState('busy');
  return (
    <div>
      {pdfState === 'busy' && createPortal(<ReportDocument r={r} rootRef={docRef} runheadRef={runheadRef} />, document.body)}
      {/* 기록 업데이트: 실시간 순위 탭처럼 우측 상단 */}
      <div className="player-updated">
        <span className="updated">
          <span className="dot" aria-hidden="true" />
          기록 업데이트 {formatDate(r.updatedAt)}
        </span>
      </div>
      <header className="page-banner player-banner">
        <p className="eyebrow">My Record</p>
        <h1>{r.name}</h1>
        <div className="player-tags">
          <span className="tag">학교<b>{r.school}</b></span>
          {r.grade && <span className="tag">학년<b>{r.grade}학년</b></span>}
          {r.position && <span className="tag">포지션<b>{r.position}</b></span>}
          {r.schoolRank && (
            <span className="tag tag-rank">
              교내 순위<b className="num">{r.schoolRank}위</b>
              {r.schoolCount ? <span className="muted"> / {r.schoolCount}명</span> : null}
            </span>
          )}
          {r.overallRank && (
            <span className="tag tag-rank">
              전체 순위<b className="num">{r.overallRank}위</b>
              <span className="muted"> / {r.overallCount}명</span>
            </span>
          )}
          {r.measuredAt && <span className="tag">측정일<b className="num">{formatMeasured(r.measuredAt, r.measuredWeekday)}</b></span>}
        </div>
      </header>

      <div className={`event-grid player-records mt-24${grip != null ? ' with-grip' : ''}`}>
        <section className="glass card glass-hover record-card-detail">
          <p className="eyebrow">홈 → 1루 → 외야 (직선 거리 55M)</p>
          <h2 className="card-title" style={{ fontSize: 24, marginTop: 8 }}>55M 직선 스프린트</h2>
          <div className="trial-grid split-grid">
            {SPRINT_COLUMNS.map((c) => {
              const v = r.records[c.key];
              return (
                <div key={c.key} className={c.key === 'sprint' ? 'final' : undefined}>
                  <small>{c.title}</small>
                  <div className={`v${typeof v !== 'number' ? ' empty' : ''}`}>
                    {formatTime(v)}
                    {typeof v === 'number' && <span className="u">{RECORD_UNIT}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        {grip != null && (
          <section className="glass card glass-hover record-card-detail">
            <p className="eyebrow">Grip Strength</p>
            <h2 className="card-title" style={{ fontSize: 24, marginTop: 8 }}>악력</h2>
            <div className="trial-grid grip-grid">
              <div>
                <small>측정 기록</small>
                <div className="v">
                  {formatGrip(grip)}
                  <span className="u">{GRIP_UNIT}</span>
                </div>
              </div>
            </div>
          </section>
        )}
        {base2 != null && (
          <section className="glass card glass-hover record-card-detail">
            <p className="eyebrow">홈 → 1루 → 2루 (베이스러닝 거리 55M)</p>
            <h2 className="card-title" style={{ fontSize: 24, marginTop: 8 }}>55M 베이스러닝</h2>
            <div className="trial-grid split-grid base-grid">
              <div>
                <small>1루 구간</small>
                <div className={`v${typeof r.records.base1 !== 'number' ? ' empty' : ''}`}>
                  {formatTime(r.records.base1)}
                  {typeof r.records.base1 === 'number' && <span className="u">{RECORD_UNIT}</span>}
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
            {r.baseRank && (
              <p className="muted small base-rank num">
                베이스러닝 전체 <b>{r.baseRank}위</b> / {r.baseCount}명
              </p>
            )}
          </section>
        )}
      </div>

      <div className="notice notice-compact mt-24">
        <span className="i" aria-hidden="true">i</span>
        <span>
          교내·전체 순위는 55M 직선 스프린트 기준입니다.{base2 != null ? ' 베이스러닝 순위는 2루 기록 기준입니다.' : ''}
        </span>
      </div>
      {/* AI 분석 리포트 (기록 반영 때 함께 생성 — 예전 파일에는 없을 수 있음) */}
      <PerformanceReport report={r.report} name={r.name} onDownload={downloadPdf} pdfState={pdfState} />

      <div className="pager air-pdf-hide" style={{ justifyContent: 'center' }}>
        <button type="button" className="btn btn-ghost" onClick={onReset}>다른 기록 조회 / 나가기</button>
      </div>
    </div>
  );
}
