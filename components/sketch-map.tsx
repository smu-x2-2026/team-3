import areas from "../data/areas.json";
import { DAY_COLORS } from "./format";
import type { ShownDay } from "./route-map";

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
const HEIGHT = 380;
const WIDTH = 360;
const R = 15;
const MIN_KM = 0.9; // 동선이 짧아도 이만큼은 보여 준다. 그래야 주변 동네 이름이 들어온다.

type Pin = { x: number; y: number; day: number; order: number; name: string };

type Name = { text: string; x: number; y: number; half: number };

const shortName = (name: string) => {
  const text = name.split(/[([]/)[0]!.trim();
  return text.length > 11 ? `${text.slice(0, 10)}…` : text;
};

// 장소 이름을 번호의 아래, 위, 오른쪽, 왼쪽 중 비어 있는 곳에 적는다.
function placeNames(pins: Pin[]): Name[] {
  const names: Name[] = [];
  for (const p of pins) {
    const text = shortName(p.name), half = text.length * 6 + 2;
    const inside = (x: number) => Math.min(Math.max(x, half + 2), WIDTH - half - 2);
    const spots = [
      { x: inside(p.x), y: p.y + R + 14 }, { x: inside(p.x), y: p.y - R - 6 },
      { x: p.x + R + 5 + half, y: p.y + 4 }, { x: p.x - R - 5 - half, y: p.y + 4 },
    ];
    const clash = (s: { x: number; y: number }) =>
      (s.x - half < 0 || s.x + half > WIDTH ? 5 : 0) +
      pins.filter((q) => q !== p && Math.abs(q.x - s.x) < half + R && Math.abs(q.y - (s.y - 4)) < R + 7).length +
      names.filter((n) => Math.abs(n.x - s.x) < n.half + half && Math.abs(n.y - s.y) < 14).length;
    const best = spots.toSorted((a, b) => clash(a) - clash(b))[0]!;
    names.push({ text, half, ...best });
  }
  return names;
}

type Label = { text: string; x: number; y: number; big: boolean };

// 지도 안에 들어오는 구와 동네 이름만, 번호나 다른 이름과 겹치지 않게 고른다.
function areaLabels(at: (lng: number, lat: number) => { x: number; y: number }, pins: Pin[], names: Name[], zones: string[], named: boolean): Label[] {
  const half = (l: Label) => l.text.length * (l.big ? 7.5 : 6) + 3;
  const inside = (l: Label) => l.x - half(l) > 0 && l.x + half(l) < WIDTH && l.y > 18 && l.y < HEIGHT - 8;
  const taken = [...pins.map((p) => ({ x: p.x, y: p.y, w: R + 2, h: R + 6 })), ...names.map((n) => ({ x: n.x, y: n.y - 4, w: n.half, h: 13 }))];
  const kept: Label[] = [];
  const free = (l: Label) => inside(l) &&
    taken.every((t) => Math.abs(t.x - l.x) > t.w + half(l) || Math.abs(t.y - (l.y - 4)) > t.h) &&
    kept.every((k) => Math.abs(k.x - l.x) > half(k) + half(l) || Math.abs(k.y - l.y) > 17);
  for (const [text, lng, lat] of ZONES) {
    const l = { text, ...at(lng, lat), big: true };
    if (free(l)) kept.push(l);
  }
  // 가까이 보면 구 한가운데가 화면 밖으로 나간다. 그럴 때는 그날 가는 구 이름을 빈 곳에 적는다.
  for (const zone of zones.filter((z) => !kept.some((k) => k.text === z))) {
    const spot = [26, HEIGHT - 16].flatMap((y) => [36, WIDTH / 2, WIDTH - 60].map((x) => ({ x, y }))).map((p) => ({ text: zone, ...p, big: true })).find(free);
    if (spot) kept.push(spot);
  }
  for (const a of areas) {
    const l = { text: a.name, ...at(a.lng, a.lat), big: false };
    if (named && free(l)) kept.push(l);
  }
  return kept;
}

function layout(days: ShownDay[]) {
  const km = (lng: number, lat: number) => ({ x: lng * 88.3, y: -lat * 111 });
  const all = days.flatMap((d) => d.places.map((p) => km(p.lng, p.lat)));
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const span = Math.max((Math.max(...xs) - Math.min(...xs)) / (WIDTH - 90), (Math.max(...ys) - Math.min(...ys)) / (HEIGHT - 110), MIN_KM / WIDTH);
  const at = (lng: number, lat: number) => {
    const p = km(lng, lat);
    return { x: WIDTH / 2 + (p.x - mid.x) / span, y: HEIGHT / 2 + 14 + (p.y - mid.y) / span };
  };
  const pins: Pin[] = days.flatMap((d) => d.places.map((p, n) => ({ ...at(p.lng, p.lat), day: d.index, order: n + 1, name: p.name })));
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

export function SketchMap({ days }: { days: ShownDay[] }) {
  const { at, pins, kmPx } = layout(days);
  const names = days.length === 1 ? placeNames(pins) : [];
  const labels = areaLabels(at, pins, names, [...new Set(days.flatMap((d) => d.places.map((p) => p.zone)))], days.length === 1);
  const river = HAN.map(([lng, lat]) => { const p = at(lng, lat); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");
  return (
    <figure className="relative overflow-hidden rounded-2xl">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block max-h-[420px] w-full bg-[#eef3ee]" role="img"
        aria-label={days.map((d) => `${d.index + 1}일차 ${d.places.map((p) => p.name).join(", ")}`).join(". ")}>
        <polyline points={river} fill="none" stroke="#c7e2f0" strokeWidth={Math.max(kmPx * 0.9, 6)} strokeLinejoin="round" strokeLinecap="round" />
        {labels.map((l) => (
          <text key={`${l.text}-${l.x}`} x={l.x} y={l.y} textAnchor="middle" fontSize={l.big ? 14 : 11.5} fontWeight={l.big ? 800 : 500} fill={l.big ? "#47604f" : "#64748b"}>{l.text}</text>
        ))}
        {days.map(({ index: i }) => (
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
        {names.map((n, i) => (
          <text key={i} x={n.x} y={n.y} textAnchor="middle" fontSize="12" fontWeight="700" fill="#111827" stroke="#eef3ee" strokeWidth="3" paintOrder="stroke">{n.text}</text>
        ))}
      </svg>
      <figcaption className="absolute right-3 bottom-2 text-xs text-sub">약도</figcaption>
    </figure>
  );
}
