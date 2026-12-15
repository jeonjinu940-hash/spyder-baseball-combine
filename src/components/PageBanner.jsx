// 섹션/탭 상단 배너: 가운데 정렬 제목 + 한 줄 설명 (어두운 레드 그라데이션)
// short: 모바일에서만 보이는 한 줄 · 명사형 설명 (있으면 모바일에서 긴 설명 대신 표시)
export default function PageBanner({ title, children, short, as: Heading = 'h1', id }) {
  return (
    <div className="container page-banner-wrap">
      <div className={`page-banner${short ? ' has-short' : ''}`}>
        <Heading id={id}>{title}</Heading>
        {children && <p className="pb-long">{children}</p>}
        {short && <p className="pb-short">{short}</p>}
      </div>
    </div>
  );
}
