// 디지털 악력계 다이어그램 (측정 종목 카드) — BaseDiagram 과 같은 선·색 규칙(.diagram .baseline/.base/.run/text)
// 위: 쥐는 손잡이 / 가운데: U자 프레임 + 조절 노브 / 아래: 둥근 본체(버튼 2개 + kg 표시창)
const BODY = [130, 172]; // 본체 원 중심
const BR = 38; // 본체 반지름 (바깥 프레임은 46)

export default function GripDiagram() {
  return (
    <svg className="diagram" viewBox="0 32 260 192" role="img" aria-label="디지털 악력계 손잡이를 쥐어 표시창에 나오는 kg 기록을 측정">
      {/* U자 프레임: 손잡이 양 끝에서 본체까지 */}
      <path className="frame" d={`M84 58 V${BODY[1]} A46 46 0 0 0 176 ${BODY[1]} V58`} />
      {/* 안쪽 V자 바 + 조절 노브 */}
      <polyline className="frame" points="84,98 130,116 176,98" />
      <rect className="base on" x="121" y="114" width="18" height="8" rx="3" />
      <line className="baseline" x1="130" y1="122" x2="130" y2={BODY[1] - BR} />
      {/* 쥐는 손잡이 */}
      <rect className="base on" x="72" y="46" width="116" height="12" rx="6" />
      <text x="196" y="56" className="strong">GRIP</text>
      {/* 둥근 본체 */}
      <circle className="frame" cx={BODY[0]} cy={BODY[1]} r={BR} />
      <circle className="baseline" cx="114" cy="154" r="4.5" />
      <circle className="baseline" cx="146" cy="154" r="4.5" />
      <rect className="baseline" x="108" y="166" width="44" height="20" rx="4" />
      <text x="130" y="180" textAnchor="middle" className="strong">00.0</text>
      <text x="186" y="184" className="strong">KG</text>
    </svg>
  );
}
