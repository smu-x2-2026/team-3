import type { PlanDay } from "../lib/plan";
import { DAY_COLORS } from "./format";

// 지도 KEY 없이 그리는 그림 지도. 장소는 실제 좌표로 찍고, 한강과 구 이름은 대략 넣었다.
const HAN: [number, number][] = [
  [126.76, 37.612], [126.808, 37.59], [126.862, 37.571], [126.891, 37.552], [126.925, 37.538], [126.948, 37.525],
  [126.965, 37.514], [126.983, 37.508], [127.0, 37.517], [127.02, 37.536], [127.04, 37.537], [127.064, 37.526],
  [127.09, 37.522], [127.112, 37.542], [127.13, 37.565], [127.19, 37.582],
];
const ZONES: [string, number, number][] = [
  ["종로구", 126.978, 37.59], ["중구", 126.996, 37.561], ["용산구", 126.98, 37.531], ["성동구", 127.041, 37.551],
  ["광진구", 127.086, 37.546], ["동대문구", 127.055, 37.582], ["중랑구", 127.093, 37.598], ["성북구", 127.018, 37.606],
  ["강북구", 127.011, 37.643], ["도봉구", 127.032, 37.669], ["노원구", 127.075, 37.653], ["은평구", 126.923, 37.62],
  ["서대문구", 126.937, 37.58], ["마포구", 126.908, 37.56], ["양천구", 126.855, 37.522], ["강서구", 126.823, 37.561],
  ["구로구", 126.857, 37.494], ["금천구", 126.901, 37.46], ["영등포구", 126.91, 37.522], ["동작구", 126.952, 37.499],
  ["관악구", 126.945, 37.467], ["서초구", 127.032, 37.473], ["강남구", 127.063, 37.497], ["송파구", 127.115, 37.505],
  ["강동구", 127.147, 37.55],
];
const HEIGHT = 300; // 화면 1px = 그림 1칸이 되게 한 높이
const WIDTH = 330;
const R = 15;

type Pin = { x: number; y: number; day: number; order: number; name: string };

function layout(days: PlanDay[]) {
  const km = (lng: number, lat: number) => ({ x: lng * 88.3, y: -lat * 111 });
  const all = days.flatMap((d) => d.places.map((p) => km(p.lng, p.lat)));
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const span = Math.max((Math.max(...xs) - Math.min(...xs)) / (WIDTH - 90), (Math.max(...ys) - Math.min(...ys)) / (HEIGHT - 110), 0.003);
  const at = (lng: number, lat: number) => {
    const p = km(lng, lat);
    return { x: WIDTH / 2 + (p.x - mid.x) / span, y: HEIGHT / 2 + 14 + (p.y - mid.y) / span };
  };
  const pins: Pin[] = days.flatMap((d, i) => d.places.map((p, n) => ({ ...at(p.lng, p.lat), day: i, order: n + 1, name: p.name })));
  // 붙어 있는 번호는 서로 살짝 밀어서 모두 읽을 수 있게 한다.
  const room = 2 * R + (days.length === 1 ? 22 : 3); // 하루짜리는 이름이 들어갈 자리까지 띄운다.
  for (let round = 0; round < 60; round++) {
    for (let a = 0; a < pins.length; a++) for (let b = a + 1; b < pins.length; b++) {
      const p = pins[a]!, q = pins[b]!;
      const dx = q.x - p.x || 0.1, dy = q.y - p.y || 0.1, gap = Math.hypot(dx, dy), push = (room - gap) / 2;
      if (push <= 0) continue;
      p.x -= (dx / gap) * push; p.y -= (dy / gap) * push;
      q.x += (dx / gap) * push; q.y += (dy / gap) * push;
    }
  }
  return { at, pins, kmPx: 1 / span };
}

export function SketchMap({ days }: { days: PlanDay[] }) {
  const { at, pins, kmPx } = layout(days);
  const river = HAN.map(([lng, lat]) => { const p = at(lng, lat); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");
  return (
    <figure className="border-b border-line">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-[300px] w-full bg-[#e6f0f5] sm:h-[360px]" role="img"
        aria-label={days.map((d, i) => `${i + 1}일차 ${d.places.map((p) => p.name).join(", ")}`).join(". ")}>
        <polyline points={river} fill="none" stroke="#c7e2f0" strokeWidth={Math.max(kmPx * 0.9, 6)} strokeLinejoin="round" strokeLinecap="round" />
        {ZONES.map(([name, lng, lat]) => { const p = at(lng, lat); return <text key={name} x={p.x} y={p.y} textAnchor="middle" fontSize="12" fontWeight="700" fill="#64748b">{name}</text>; })}
        {days.map((_, i) => (
          <polyline key={i} points={pins.filter((p) => p.day === i).map((p) => `${p.x},${p.y}`).join(" ")} fill="none"
            stroke={DAY_COLORS[i]} strokeWidth="3" strokeDasharray="6 4" strokeLinejoin="round" />
        ))}
        {pins.map((p) => (
          <g key={`${p.day}-${p.order}`}>
            <title>{p.name}</title>
            <circle cx={p.x} cy={p.y} r={R} fill={DAY_COLORS[p.day]} stroke="#fff" strokeWidth="2" />
            <text x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff">{days.length > 1 ? `${p.day + 1}-${p.order}` : p.order}</text>
          </g>
        ))}
        {days.length === 1 && pins.map((p) => (
          <text key={p.order} x={p.x} y={p.y + R + 14} textAnchor="middle" fontSize="12" fontWeight="700" fill="#111827" stroke="#e6f0f5" strokeWidth="3" paintOrder="stroke">{p.name.split(/[([]/)[0]}</text>
        ))}
      </svg>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2 text-sm text-sub">
        {days.map((d, i) => (
          <span key={i} className="flex items-center gap-1.5 font-bold text-ink">
            <i aria-hidden className="size-3 rounded-full" style={{ background: DAY_COLORS[i] }} />{i + 1}일차 {d.zone}
          </span>
        ))}
        <span>대략 그린 그림 지도예요. 실제 길은 길찾기로 확인하세요.</span>
      </figcaption>
    </figure>
  );
}
