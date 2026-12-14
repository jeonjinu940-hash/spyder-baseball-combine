// 나의 기록 + AI 분석 리포트를 A4 PDF로 저장 (브라우저 안에서만 처리 — 서버로 보내지 않음)
// · 화면을 PC 너비(1240px)로 다시 그려 캡처하므로 휴대폰에서 받아도 같은 모양
// · [data-pdf-block] 단위로 페이지를 나눠 섹션이 중간에 잘리지 않게 함(한 페이지보다 긴 블록만 나눔)
// · 라이브러리(html2canvas-pro·jspdf)는 버튼을 누를 때만 불러온다

const PAGE_W = 210; // mm (A4)
const PAGE_H = 297;
const MARGIN = 10;
const BG = '#0b0b0c';
const SVG_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-size', 'font-weight', 'font-family', 'letter-spacing'];

// SVG는 이미지로 그려져 바깥 CSS가 적용되지 않으므로 계산된 스타일을 속성으로 옮긴다
function inlineSvgStyles(doc) {
  doc.querySelectorAll('[data-pdf-root] svg, [data-pdf-root] svg *').forEach((el) => {
    const cs = doc.defaultView.getComputedStyle(el);
    el.setAttribute('style', SVG_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';'));
  });
}

export async function downloadReportPdf(root, fileName) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  let blocks = [];
  let rootW = 0;
  const canvas = await html2canvas(root, {
    windowWidth: 1240,
    scale: 2,
    backgroundColor: BG,
    useCORS: true,
    logging: false,
    onclone: (doc) => {
      doc.documentElement.classList.add('pdf-export');
      const r = doc.querySelector('[data-pdf-root]');
      inlineSvgStyles(doc);
      const box = r.getBoundingClientRect();
      rootW = box.width;
      blocks = [...r.querySelectorAll('[data-pdf-block]')].map((el) => {
        const b = el.getBoundingClientRect();
        return [b.top - box.top, b.bottom - box.top];
      });
    },
  });

  const k = canvas.width / (rootW || canvas.width); // CSS px → canvas px
  const cuts = blocks.map(([a, b]) => [Math.floor(a * k), Math.ceil(b * k)]).sort((x, y) => x[0] - y[0]);
  const contentW = PAGE_W - MARGIN * 2;
  const pxPerMm = canvas.width / contentW;
  const cap = Math.floor((PAGE_H - MARGIN * 2) * pxPerMm); // 한 페이지에 들어가는 canvas 높이

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const slice = document.createElement('canvas');
  const ctx = slice.getContext('2d');
  let y = 0;
  let page = 0;
  while (y < canvas.height - 2) {
    // 이 페이지에 끝까지 들어가는 마지막 블록의 끝에서 자름
    const fits = cuts.filter(([, b]) => b > y && b <= y + cap);
    let end = fits.length ? Math.max(...fits.map(([, b]) => b)) : Math.min(canvas.height, y + cap);
    if (y + cap >= canvas.height) end = canvas.height;
    const h = end - y;
    slice.width = canvas.width;
    slice.height = h;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, slice.width, h);
    ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    if (page) pdf.addPage();
    pdf.setFillColor(BG);
    pdf.rect(0, 0, PAGE_W, PAGE_H, 'F');
    pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN, MARGIN, contentW, h / pxPerMm);
    page++;
    // 다음 페이지는 다음 블록 시작에서 (블록 사이 여백은 건너뜀)
    const next = cuts.find(([a]) => a >= end);
    y = next && next[0] - end < 80 * k ? next[0] : end;
  }
  pdf.save(fileName);
}
