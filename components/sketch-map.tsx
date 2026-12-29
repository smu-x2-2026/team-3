import { useRef, useState, type PointerEvent } from "react";
import areas from "../data/areas.json";
import { DAY_COLORS, formatKm } from "./format";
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

type Pin = { id: number; x: number; y: number; day: number; order: number; name: string };

type Name = { text: string; x: number; y: number; half: number };

export const shortName = (name: string) => {
  const text = name.split(/[([]/)[0]!.trim();
  return text.length > 11 ? `${text.slice(0, 10)}…` : text;
};

// 장소 이름을 번호의 아래, 위, 오른쪽, 왼쪽 중 비어 있는 곳에 적는다.
function placeNames(shown: Pin[], pins: Pin[]): Name[] {
  const names: Name[] = [];
  for (const p of shown) {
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

type Box = { x: number; y: number; w: number; h: number };
type Label = { text: string; x: number; y: number; big: boolean };

// 지도 안에 들어오는 구와 동네 이름만, 번호나 다른 이름과 겹치지 않게 고른다.
function areaLabels(at: (lng: number, lat: number) => { x: number; y: number }, pins: Pin[], names: Name[], zones: string[], named: boolean, lines: Box[]): Label[] {
  const half = (l: Label) => l.text.length * (l.big ? 7.5 : 6) + 3;
  const inside = (l: Label) => l.x - half(l) > 0 && l.x + half(l) < WIDTH && l.y > 18 && l.y < HEIGHT - 8;
  // 앞의 두 자리는 확대 버튼과 "약도" 글자다.
  const taken = [{ x: WIDTH - 26, y: 66, w: 28, h: 72 }, { x: WIDTH - 30, y: HEIGHT - 18, w: 24, h: 16 }, ...lines, ...pins.map((p) => ({ x: p.x, y: p.y, w: R + 2, h: R + 6 })), ...names.map((n) => ({ x: n.x, y: n.y - 4, w: n.half, h: 13 }))];
  const kept: Label[] = [];
  const free = (l: Label) => inside(l) &&
    taken.every((t) => Math.abs(t.x - l.x) > t.w + half(l) || Math.abs(t.y - (l.y - 4)) > t.h) &&
    kept.every((k) => Math.abs(k.x - l.x) > half(k) + half(l) || Math.abs(k.y - l.y) > 17);
  for (const [text, lng, lat] of ZONES) {
    const l = { text, ...at(lng, lat), big: true };
    if (free(l)) kept.push(l);
  }
  // 가까이 보면 구 한가운데가 화면 밖으로 나간다. 보이는 장소가 모두 한 구에 있을 때만 그 이름을 빈 곳에 적는다.
  // 여러 구가 보일 때 빈 곳에 적으면 실제와 다른 방향에 놓일 수 있다.
  for (const zone of zones.length === 1 && !kept.length ? zones : []) {
    const spot = [26, HEIGHT - 16].flatMap((y) => [36, WIDTH / 2, WIDTH - 60].map((x) => ({ x, y }))).map((p) => ({ text: zone, ...p, big: true })).find(free);
    if (spot) kept.push(spot);
  }
  for (const a of areas) {
    const l = { text: a.name, ...at(a.lng, a.lat), big: false };
    if (named && free(l)) kept.push(l);
  }
  return kept;
}

// 얼마나 확대했는지(k)와 화면 가운데에 둘 곳(x, y). 확대하지 않으면 코스 전체가 보인다.
type View = { k: number; x: number; y: number };
const WHOLE: View = { k: 1, x: WIDTH / 2, y: HEIGHT / 2 };
const NAMES_FROM = 2.5; // 여러 날을 함께 볼 때는 이만큼 확대해야 장소 이름을 적는다

// 코스 전체가 들어오는 크기를 먼저 구하고, 거기서 확대하거나 옮긴다. 번호 크기는 그대로라 확대할수록 붙어 있던 번호가 벌어진다.
function layout(days: ShownDay[], view: View) {
  const km = (lng: number, lat: number) => ({ x: lng * 88.3, y: -lat * 111 });
  const all = days.flatMap((d) => d.places.map((p) => km(p.lng, p.lat)));
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const span = Math.max((Math.max(...xs) - Math.min(...xs)) / (WIDTH - 110), (Math.max(...ys) - Math.min(...ys)) / (HEIGHT - 110), MIN_KM / WIDTH);
  const base = (lng: number, lat: number) => {
    const p = km(lng, lat);
    return { x: WIDTH / 2 + (p.x - mid.x) / span, y: HEIGHT / 2 + 14 + (p.y - mid.y) / span };
  };
  const at = (lng: number, lat: number) => {
    const p = base(lng, lat);
    return { x: WIDTH / 2 + (p.x - view.x) * view.k, y: HEIGHT / 2 + (p.y - view.y) * view.k };
  };
  const pins: Pin[] = days.flatMap((d) => d.places.map((p, n) => ({ id: p.id, ...at(p.lng, p.lat), day: d.index, order: n + 1, name: p.name })));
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
  const maxZoom = Math.min(Math.max((span * WIDTH) / 0.7, 2), 24); // 가로 700m가 보일 때까지 확대한다
  return { at, base, pins, kmPx: view.k / span, maxZoom };
}

// 코스 바깥으로 너무 멀리 나가지 않게 한다.
function keepInside({ k, x, y }: View, maxZoom: number): View {
  const zoom = Math.min(Math.max(k, 1), maxZoom);
  const [w, h] = [WIDTH / 2 / zoom, HEIGHT / 2 / zoom];
  return { k: zoom, x: Math.min(Math.max(x, w), WIDTH - w), y: Math.min(Math.max(y, h), HEIGHT - h) };
}

type Props = { days: ShownDay[]; picked: number | null; onPick: (id: number) => void };

export function SketchMap({ days, picked, onPick }: Props) {
  const [view, setView] = useState(WHOLE);
  const [last, setLast] = useState(picked);
  const svg = useRef<SVGSVGElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const { at, base, pins, kmPx, maxZoom } = layout(days, view);

  // 고른 번호가 확대한 화면 밖에 있으면 그곳으로 옮겨 간다.
  const show = (id: number | null) => {
    const pin = pins.find((p) => p.id === id);
    const place = days.flatMap((d) => d.places).find((p) => p.id === id);
    if (!pin || !place || (pin.x > R && pin.x < WIDTH - R && pin.y > R && pin.y < HEIGHT - R)) return;
    setView((v) => keepInside({ k: v.k, ...base(place.lng, place.lat) }, maxZoom));
  };
  if (picked !== last) { setLast(picked); show(picked); }

  // 화면의 한 점을 그대로 둔 채 확대하거나 줄인다. 점을 주지 않으면 고른 장소가 기준이고, 없으면 가운데에서 가장 가까운 장소가 기준이다. 그래야 빈 곳만 커지지 않는다.
  const zoom = (times: number, spot?: { x: number; y: number }) => {
    const middle = { x: WIDTH / 2, y: HEIGHT / 2 };
    const near = pins.filter((p) => p.x > 0 && p.x < WIDTH && p.y > 0 && p.y < HEIGHT)
      .sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y));
    const s = spot ?? near.find((p) => p.id === picked) ?? near[0] ?? middle;
    setView((v) => {
      const k = Math.min(Math.max(v.k * times, 1), maxZoom);
      const [dx, dy] = [s.x - WIDTH / 2, s.y - HEIGHT / 2];
      return keepInside({ k, x: v.x + dx / v.k - dx / k, y: v.y + dy / v.k - dy / k }, maxZoom);
    });
  };

  // 화면 좌표를 그림 좌표로 바꾼다.
  const spotOf = (e: { clientX: number; clientY: number }) => {
    const box = svg.current!.getBoundingClientRect();
    const scale = Math.min(box.width / WIDTH, box.height / HEIGHT);
    return { x: (e.clientX - box.left - (box.width - WIDTH * scale) / 2) / scale, y: (e.clientY - box.top - (box.height - HEIGHT * scale) / 2) / scale };
  };

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const before = fingers.current.get(e.pointerId);
    if (!before || view.k === 1) return;
    const now = spotOf(e);
    if (!dragged.current && Math.hypot(now.x - before.x, now.y - before.y) < 5) return; // 누르다가 살짝 흔들린 것은 넘긴다
    dragged.current = true;
    svg.current!.setPointerCapture(e.pointerId);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    if (other) zoom(Math.hypot(now.x - other.x, now.y - other.y) / Math.max(Math.hypot(before.x - other.x, before.y - other.y), 1), { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
    else setView((v) => keepInside({ k: v.k, x: v.x - (now.x - before.x) / v.k, y: v.y - (now.y - before.y) / v.k }, maxZoom));
  }
  const lift = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };

  const named = days.length === 1 || view.k >= NAMES_FROM;
  const seen = pins.filter((p) => p.x > 0 && p.x < WIDTH && p.y > 0 && p.y < HEIGHT);
  const names = placeNames(named ? seen : seen.filter((p) => p.id === picked), pins);
  const river = HAN.map(([lng, lat]) => { const p = at(lng, lat); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");
  // 장소와 장소 사이에 가는 방향과 직선거리를 적는다. 자리가 좁으면 거리는 뺀다.
  const legs = days.flatMap((d) => d.km.flatMap((km, i) => {
    const [a, b] = [d.places[i]!, d.places[i + 1]!].map((p) => pins.find((q) => q.id === p.id)!) as [Pin, Pin];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    return length < 2 * R + 14 ? [] : [{ id: `${a.id}-${b.id}`, km, length, day: d.index, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, turn: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }];
  }));
  // 동네 이름이 선이나 거리 글자 위에 놓이지 않게, 선을 따라 자리를 잡아 둔다.
  const lines: Box[] = legs.flatMap((l) => {
    const [cos, sin] = [Math.cos((l.turn * Math.PI) / 180), Math.sin((l.turn * Math.PI) / 180)];
    const dots = Array.from({ length: Math.ceil(l.length / 12) + 1 }, (_, i) => i * 12 - l.length / 2).map((t) => ({ x: l.x + cos * t, y: l.y + sin * t, w: 3, h: 9 }));
    return [...dots, { x: l.x, y: l.y - 14, w: 30, h: 14 }];
  });
  const labels = areaLabels(at, pins, names, [...new Set(seen.map((s) => days.flatMap((d) => d.places).find((p) => p.id === s.id)!.zone))], named, lines);
  const button = "flex size-10 items-center justify-center bg-white text-xl font-bold hover:bg-chip disabled:text-faint";

  return (
    <figure className="relative overflow-hidden rounded-2xl bg-linear-160 from-[#f7fbe4] to-[#eaf5fd]">
      <svg ref={svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label="코스 약도"
        className={`block max-h-[420px] w-full select-none ${view.k > 1 ? "cursor-grab touch-none active:cursor-grabbing" : "touch-manipulation"}`}
        onPointerDown={(e) => { if (!fingers.current.size) dragged.current = false; fingers.current.set(e.pointerId, spotOf(e)); }}
        onPointerMove={onMove} onPointerUp={lift} onPointerCancel={lift} onPointerLeave={lift}
        onClickCapture={(e) => { if (dragged.current) { e.stopPropagation(); dragged.current = false; } }}
        onDoubleClick={(e) => zoom(2, spotOf(e))}>
        <polyline points={river} fill="none" stroke="#a9d6fb" strokeWidth={Math.max(kmPx * 0.9, 6)} strokeLinejoin="round" strokeLinecap="round" />
        {labels.map((l) => (
          <text key={`${l.text}-${l.big}`} x={l.x} y={l.y} textAnchor="middle" fontSize={l.big ? 14 : 11.5} fontWeight={l.big ? 800 : 500} fill={l.big ? "#3d566e" : "#56697d"}>{l.text}</text>
        ))}
        {days.map(({ index: i }) => (
          <polyline key={i} points={pins.filter((p) => p.day === i).map((p) => `${p.x},${p.y}`).join(" ")} fill="none"
            stroke={DAY_COLORS[i]} strokeWidth="3" strokeDasharray="6 4" strokeLinejoin="round" />
        ))}
        {legs.map((l) => (
          <g key={l.id} className="pointer-events-none">
            <path d="M-5 -6L6 0L-5 6Z" transform={`translate(${l.x} ${l.y}) rotate(${l.turn})`} fill={DAY_COLORS[l.day]} stroke="#f4f9f0" strokeWidth="1.5" />
            {named && l.length > 95 && <text x={l.x} y={l.y - 10} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={DAY_COLORS[l.day]} stroke="#f4f9f0" strokeWidth="3" paintOrder="stroke">{formatKm(l.km)}</text>}
          </g>
        ))}
        {pins.map((p) => (
          <g key={p.id} role="button" tabIndex={0} aria-pressed={p.id === picked} aria-label={`${p.day + 1}일차 ${p.order}번째 ${p.name}`}
            onClick={() => onPick(p.id)} onFocus={() => { if (!fingers.current.size) show(p.id); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(p.id); } }}
            className={`origin-center cursor-pointer transition-transform [transform-box:fill-box] motion-reduce:transition-none ${p.id === picked ? "scale-130" : ""}`}>
            <title>{p.name}</title>
            <circle cx={p.x} cy={p.y} r={R + 4} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={R} fill={DAY_COLORS[p.day]} stroke="#fff" strokeWidth="2" />
            <text x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff">{days.length > 1 ? `${p.day + 1}-${p.order}` : p.order}</text>
          </g>
        ))}
        {names.map((n, i) => (
          <text key={i} className="pointer-events-none" x={n.x} y={n.y} textAnchor="middle" fontSize="12" fontWeight="700" fill="#14283c" stroke="#f4f9f0" strokeWidth="3" paintOrder="stroke">{n.text}</text>
        ))}
      </svg>
      <div role="group" aria-label="지도 크기" className="absolute top-2 right-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
        <button type="button" aria-label="지도 확대" disabled={view.k >= maxZoom} onClick={() => zoom(1.7)} className={button}>+</button>
        <button type="button" aria-label="지도 축소" disabled={view.k === 1} onClick={() => zoom(1 / 1.7)} className={button}>−</button>
        {view.k > 1 && <button type="button" onClick={() => setView(WHOLE)} className={`${button} text-xs`}>전체<span className="sr-only"> 코스 보기</span></button>}
      </div>
      <figcaption className="pointer-events-none absolute right-3 bottom-2 text-xs text-sub">약도</figcaption>
    </figure>
  );
}
