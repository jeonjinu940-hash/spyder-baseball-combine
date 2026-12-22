// 악력계 다이어그램 (측정 종목 카드) — BaseDiagram 과 같은 선·색 규칙(.diagram .baseline/.base/.run/text)
const C = [130, 92]; // 눈금판 중심
const R = 54;
const polar = (deg, r) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)];
};

export default function GripDiagram() {
  const ticks = [-120, -90, -60, -30, 0, 30, 60, 90, 120];
  const [nx, ny] = polar(55, 40);
  return (
    <svg className="diagram" viewBox="0 32 260 192" role="img" aria-label="악력계 손잡이를 쥐어 눈금판에 표시되는 kg 기록을 측정">
      {/* 눈금판 */}
      <circle className="baseline" cx={C[0]} cy={C[1]} r={R} />
      {ticks.map((d) => {
        const [x1, y1] = polar(d, R - 9);
        const [x2, y2] = polar(d, R - 2);
        return <line key={d} className="baseline" x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      <polyline className="run" points={`${C[0]},${C[1]} ${nx.toFixed(1)},${ny.toFixed(1)}`} />
      <rect className="base on" x={C[0] - 5} y={C[1] - 5} width="10" height="10" transform={`rotate(45 ${C[0]} ${C[1]})`} />
      <text x={C[0]} y={C[1] + 30} textAnchor="middle" className="strong">KG</text>
      {/* 손잡이 틀 + 쥐는 막대 */}
      <rect className="baseline" x="96" y="148" width="68" height="62" rx="14" />
      <line className="baseline" x1={C[0]} y1={C[1] + R} x2={C[0]} y2="148" />
      <rect className="base on" x="112" y="173" width="36" height="12" rx="6" />
      <text x="178" y="183" className="strong">GRIP</text>
      <text x="64" y="96" textAnchor="end">DIAL</text>
    </svg>
  );
}
