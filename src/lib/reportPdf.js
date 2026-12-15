// AI 분석 리포트 PDF (브라우저 안에서만 만들고 서버로 보내지 않음)
// · src/components/ReportDocument.jsx 의 'A4 리포트 문서'(794px, 흰 바탕)를 캡처해 A4 페이지에 이어 붙인다
// · [data-pdf-block] 경계에서만 페이지를 나누고, [data-pdf-keep](섹션 제목)은 다음 블록과 같은 페이지에 둔다
// · 2쪽부터 머리글(선수 이름), 모든 쪽에 바닥글(쪽 번호)
// · 라이브러리(html2canvas-pro·jspdf)는 버튼을 누를 때만 불러온다

const PAGE_W = 210; // mm (A4)
const PAGE_H = 297;
const FOOT = 16; // 바닥글 영역 (mm)
const GAP = 5; // 머리글과 본문 사이 (mm)
const BOTTOM_PAD = 4; // 본문과 바닥글 사이 (mm)
const SVG_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-size', 'font-weight', 'font-family', 'letter-spacing'];

// SVG는 이미지로 그려져 바깥 CSS가 적용되지 않으므로 계산된 스타일을 속성으로 옮긴다
function inlineSvgStyles(doc) {
  doc.querySelectorAll('.pdf-doc svg, .pdf-doc svg *').forEach((el) => {
    const cs = doc.defaultView.getComputedStyle(el);
    el.setAttribute('style', SVG_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';'));
  });
}

async function capture(html2canvas, el, onclone) {
  return html2canvas(el, {
    windowWidth: 1240, // 휴대폰에서도 PC 규칙으로 그림
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    onclone: (doc) => {
      doc.documentElement.classList.add('pdf-export');
      const stage = doc.querySelector('.pdf-stage');
      if (stage) stage.style.left = '0px';
      inlineSvgStyles(doc);
      onclone?.(doc);
    },
  });
}

export async function downloadReportPdf(docEl, runheadEl, fileName) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  if (document.fonts?.ready) await document.fonts.ready;

  let blocks = [];
  let docW = 0;
  const canvas = await capture(html2canvas, docEl, (doc) => {
    const root = doc.querySelector('[data-pdf-root]');
    const box = root.getBoundingClientRect();
    docW = box.width;
    blocks = [...root.querySelectorAll('[data-pdf-block]')].map((el) => {
      const b = el.getBoundingClientRect();
      return { top: b.top - box.top, bottom: b.bottom - box.top, keep: el.hasAttribute('data-pdf-keep') };
    });
  });
  const head = runheadEl ? await capture(html2canvas, runheadEl) : null;

  const k = canvas.width / (docW || canvas.width); // CSS px → canvas px
  const cuts = blocks.map((b) => ({ top: Math.floor(b.top * k), bottom: Math.ceil(b.bottom * k), keep: b.keep })).sort((a, b) => a.top - b.top || a.bottom - b.bottom);
  const pxPerMm = canvas.width / PAGE_W;
  const headH = head ? head.height / pxPerMm : 0;

  // 페이지 나누기
  const pages = [];
  let y = 0;
  while (y < canvas.height - 2) {
    const first = pages.length === 0;
    const top = first ? 0 : headH + GAP;
    const cap = Math.floor((PAGE_H - FOOT - BOTTOM_PAD - top) * pxPerMm);
    let end;
    if (y + cap >= canvas.height) end = canvas.height;
    else {
      const fit = cuts.filter((c) => c.bottom > y && c.bottom <= y + cap).sort((a, b) => a.bottom - b.bottom);
      // 섹션 제목만 페이지 끝에 남지 않게: 맨 끝 블록이 제목이면 그 앞에서 자름
      while (fit.length > 1 && fit[fit.length - 1].keep) fit.pop();
      if (fit.length === 1 && fit[0].keep && fit[0].top > y) end = fit[0].top; // 제목만 들어가면 제목부터 다음 쪽으로
      else end = fit.length ? fit[fit.length - 1].bottom : y + cap; // 한 페이지보다 긴 블록만 중간에서 자름
    }
    pages.push({ y, end, top });
    const next = cuts.filter((c) => c.top >= end).sort((a, b) => a.top - b.top)[0];
    y = next ? next.top : end;
  }

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const slice = document.createElement('canvas');
  const ctx = slice.getContext('2d');
  const headImg = head?.toDataURL('image/jpeg', 0.92);
  pages.forEach((p, i) => {
    if (i) pdf.addPage();
    const h = p.end - p.y;
    slice.width = canvas.width;
    slice.height = h;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, slice.width, h);
    ctx.drawImage(canvas, 0, p.y, canvas.width, h, 0, 0, canvas.width, h);
    pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, p.top, PAGE_W, h / pxPerMm);
    if (i && headImg) pdf.addImage(headImg, 'JPEG', 0, 0, PAGE_W, headH);
    // 바닥글: 구분선 + 왼쪽 프로그램명, 오른쪽 쪽 번호 (영문·숫자만이라 기본 글꼴 사용)
    const fy = PAGE_H - FOOT + 6;
    pdf.setDrawColor(225, 225, 225);
    pdf.setLineWidth(0.2);
    pdf.line(14, fy - 4, PAGE_W - 14, fy - 4);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(140, 140, 140);
    pdf.text('SPYDER BASEBALL COMBINE 2026  |  AI PLAYER PERFORMANCE REPORT', 14, fy);
    pdf.text(`${i + 1} / ${pages.length}`, PAGE_W - 14, fy, { align: 'right' });
  });
  pdf.save(fileName);
}
