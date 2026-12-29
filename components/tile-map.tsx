"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import tiles from "../data/map-tiles.json";
import { fitView, spread, tilesIn, toScreen, toWorld, zoomAt, type Point, type Size, type View } from "../lib/map-view";
import { DAY_COLORS, formatKm } from "./format";
import type { ShownDay } from "./route-map";
import { shortName } from "./sketch-map";

const R = 17;
const FLY = 550; // 고른 장소로 날아가는 시간(밀리초)
const clampZ = (z: number) => Math.min(Math.max(z, tiles.minZoom), tiles.maxZoom);
const tileZ = (z: number) => Math.min(Math.max(Math.floor(z + 0.3), 0), tiles.maxZoom);

type Props = { days: ShownDay[]; picked: number | null; big: boolean; onPick: (id: number) => void; onFail: () => void };

// 실제 도로와 역이 보이는 지도. 휴대폰에서 작은 지도를 한 손가락으로 밀면 화면이 내려가고, 두 손가락으로 움직인다. 크게 보기에서는 한 손가락으로 움직인다.
export function TileMap({ days, picked, big, onPick, onFail }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [view, setView] = useState<View | null>(null); // null이면 코스 전체
  const [flyZ, setFlyZ] = useState<number | null>(null); // 날아가는 동안 쓸 지도 조각의 단계. 지나가는 곳까지 불러오지 않는다
  const fingers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const loaded = useRef(false); // 한 조각이라도 불러왔으면 몇 조각이 실패해도 지도를 그대로 쓴다
  const [holding, setHolding] = useState(false);

  const stops = useMemo(() => days.flatMap((d) => d.places.map((p, i) => ({ id: p.id, name: p.name, day: d.index, order: i + 1, world: toWorld(p.lng, p.lat) }))), [days]);
  const whole = useMemo(() => size && fitView(stops.map((s) => s.world), size, { w: 58, h: 66 }, tiles.minZoom, tiles.fitZoom), [stops, size]);
  const now = view ?? whole;

  useEffect(() => {
    const el = box.current!;
    const watch = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) setSize({ w: el.clientWidth, h: el.clientHeight }); }) /* 다른 탭에 가려 있으면 크기가 0이다 */;
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const latest = useRef({ now, whole, stops });
  useEffect(() => { latest.current = { now, whole, stops }; });

  // 장소를 고르면 그 주변으로 날아가고, 고른 것을 닫으면 코스 전체로 돌아온다.
  const ready = size !== null;
  const last = useRef<number | null>(null);
  useEffect(() => {
    const { now: from, whole: all, stops: list } = latest.current;
    if (!ready || !from || !all || last.current === picked) return;
    last.current = picked;
    const stop = list.find((s) => s.id === picked);
    const to = stop ? { ...stop.world, z: Math.max(from.z, tiles.lookZoom) } : all;
    const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : FLY;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const p = time ? Math.min(Math.max((t - start) / time, 0), 1) : 1;
      if (p === 1) { setFlyZ(null); setView(stop ? to : null); return; }
      const e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
      const z = from.z + (to.z - from.z) * e;
      // 확대한 만큼 천천히 옮겨야 눈이 따라간다.
      const m = Math.abs(to.z - from.z) < 0.01 ? e : (2 ** -from.z - 2 ** -z) / (2 ** -from.z - 2 ** -to.z);
      setFlyZ(Math.min(tileZ(from.z), tileZ(to.z)));
      setView({ x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m, z });
      frame = requestAnimationFrame(step);
    });
    return () => { cancelAnimationFrame(frame); setFlyZ(null); };
  }, [picked, ready]);

  // 크게 보기에서는 휠로, 작은 지도에서는 Ctrl+휠(노트북은 두 손가락 벌리기)로 확대한다. 그래야 화면을 내리다가 지도가 커지지 않는다.
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: globalThis.WheelEvent) => {
      if (!big && !e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect(), s = { w: el.clientWidth, h: el.clientHeight };
      setView((v) => { const from = v ?? latest.current.whole!; return zoomAt(from, clampZ(from.z - Math.max(-60, Math.min(60, e.deltaY)) / 150), { x: e.clientX - r.left, y: e.clientY - r.top }, s); });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [big]);

  const spotOf = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const change = (next: (v: View) => View) => setView((v) => next(v ?? whole!));
  const pan = (dx: number, dy: number) => change((v) => ({ ...v, x: v.x - dx / 2 ** v.z, y: v.y - dy / 2 ** v.z }));

  function onMove(e: PointerEvent) {
    const before = fingers.current.get(e.pointerId);
    if (!before || !size) return;
    if (e.pointerType === "touch" && !big && fingers.current.size < 2) return;
    const spot = spotOf(e);
    if (!dragged.current && Math.hypot(spot.x - before.x, spot.y - before.y) < 5) return; // 누르다가 살짝 흔들린 것은 넘긴다
    if (!dragged.current) { dragged.current = true; setHolding(true); }
    box.current!.setPointerCapture(e.pointerId);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, spot);
    if (!other) return pan(spot.x - before.x, spot.y - before.y);
    const mid = (p: Point) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 });
    const times = Math.hypot(spot.x - other.x, spot.y - other.y) / Math.max(Math.hypot(before.x - other.x, before.y - other.y), 1);
    pan(mid(spot).x - mid(before).x, mid(spot).y - mid(before).y);
    change((v) => zoomAt(v, clampZ(v.z + Math.log2(Math.max(times, 0.1))), mid(spot), size));
  }
  const lift = (e: PointerEvent) => { fingers.current.delete(e.pointerId); if (fingers.current.size) return; setHolding(false); setTimeout(() => { dragged.current = false; }); }; // 끌고 난 뒤 바로 오는 클릭만 막는다

  const pins = size && now ? spread(stops.map((s) => ({ ...s, ...toScreen(s.world, now, size) })), 2 * R + 3) : [];
  // 버튼으로 확대할 때는 고른 장소, 없으면 가운데에서 가장 가까운 장소가 기준이다. 그래야 빈 곳만 커지지 않는다.
  const zoom = (step: number) => {
    if (!size) return;
    const mid = { x: size.w / 2, y: size.h / 2 };
    const seen = pins.filter((p) => p.x > 0 && p.x < size.w && p.y > 0 && p.y < size.h).toSorted((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y));
    change((v) => zoomAt(v, clampZ(v.z + step), seen.find((p) => p.id === picked) ?? seen[0] ?? mid, size));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== box.current) return;
    const move = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (move) { e.preventDefault(); pan(move[0]!, move[1]!); }
  };

  // 이름은 번호나 다른 이름을 가리지 않을 때만 적는다. 고른 장소의 이름은 늘 적는다.
  const names: { id: number; text: string; x: number; y: number; half: number }[] = [];
  for (const p of pins.toSorted((a, b) => Number(b.id === picked) - Number(a.id === picked))) {
    const text = shortName(p.name), half = text.length * 6.5 + 8, n = { id: p.id, text, x: size ? Math.min(Math.max(p.x, half + 4), size.w - half - 4) : p.x, y: p.y + R + 14 + (p.id === picked ? 6 : 0), half };
    const clash = pins.some((q) => q.id !== p.id && Math.abs(q.x - n.x) < half + R && Math.abs(q.y - n.y) < R + 11) || names.some((m) => Math.abs(m.x - n.x) < m.half + half && Math.abs(m.y - n.y) < 24);
    if (!clash || p.id === picked) names.push(n);
  }
  // 장소 사이에 가는 방향과 직선거리를 적는다. 번호나 이름과 겹치지 않는 자리를 찾고, 없으면 뺀다.
  const roomy = (x: number, y: number) => !pins.some((p) => Math.abs(p.x - x) < 34 + R && Math.abs(p.y - y) < R + 9) && !names.some((n) => Math.abs(n.x - x) < 34 + n.half && Math.abs(n.y - y) < 21);
  const legs = days.flatMap((d) => d.km.flatMap((km, i) => {
    const [a, b] = [d.places[i]!, d.places[i + 1]!].map((p) => pins.find((q) => q.id === p.id));
    if (!a || !b) return [];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    const label = [[0, -18], [0, 18], [44, 0], [-44, 0]].map(([dx, dy]) => ({ x: x + dx!, y: y + dy! })).find((s) => roomy(s.x, s.y));
    return [{ id: `${a.id}-${b.id}`, km, length, label, day: d.index, x, y, turn: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }];
  }));

  const tz = flyZ ?? (now ? tileZ(now.z) : 0);
  const layer = (z: number) => size && now && tilesIn(now, size, z).map((t) => (
    <Image key={`${z}/${t.x}/${t.y}`} src={tiles.url.replace("{z}", String(z)).replace("{x}", String(t.x)).replace("{y}", String(t.y))} alt="" unoptimized loading="eager" width={256} height={256} draggable={false}
      onLoad={() => { loaded.current = true; }} onError={() => { if (!loaded.current) onFail(); }} className="pointer-events-none absolute max-w-none" style={{ left: 0, top: 0, width: Math.ceil(t.side) + 1, height: Math.ceil(t.side) + 1, transform: `translate(${t.left}px, ${t.top}px)` }} />
  ));
  const button = "flex size-10 items-center justify-center bg-paper text-xl hover:bg-chip disabled:text-faint";

  return (
    <div ref={box} role="group" aria-label="코스 지도. 화살표 키로 옮길 수 있어요" tabIndex={0} onKeyDown={onKey}
      className={`relative isolate overflow-hidden bg-chip select-none ${big ? "h-full touch-none" : "h-[340px] touch-pan-y rounded-2xl lg:h-[clamp(440px,56dvh,640px)]"} ${holding ? "cursor-grabbing" : "cursor-grab"}`}
      onPointerDown={(e) => { if (!fingers.current.size) dragged.current = false; fingers.current.set(e.pointerId, spotOf(e)); }}
      onPointerMove={onMove} onPointerUp={lift} onPointerCancel={lift} onPointerLeave={lift}
      onClickCapture={(e) => { if (dragged.current) { e.stopPropagation(); dragged.current = false; } }}
      onDoubleClick={(e) => { if (size && !(e.target as Element).closest("button, a")) change((v) => zoomAt(v, clampZ(v.z + 1), spotOf(e), size)); }}>
      {/* 배경 지도는 색을 살짝 옅게 해서 번호와 선이 잘 보이게 한다. 아래에 넓은 조각을 깔아 불러오는 동안 비어 보이지 않게 한다. */}
      <div aria-hidden className="absolute inset-0 map-tiles [filter:saturate(.8)_brightness(1.05)_contrast(.9)]">{layer(Math.max(tz - 2, 0))}{layer(tz)}</div>
      {size && (
        <svg aria-hidden width={size.w} height={size.h} className="pointer-events-none absolute inset-0">
          {days.map(({ index }) => {
            const line = pins.filter((p) => p.day === index).map((p) => `${p.x},${p.y}`).join(" ");
            return (
              <g key={index} fill="none" strokeLinejoin="round" strokeLinecap="round">
                <polyline points={line} stroke="#fff" strokeWidth="9" opacity=".9" />
                <polyline points={line} stroke={DAY_COLORS[index]} strokeWidth="4.5" />
              </g>
            );
          })}
          {legs.filter((l) => l.length > 2 * R + 16).map((l) => (
            <g key={l.id}>
              <path d="M-6 -7.5L8 0L-6 7.5Z" transform={`translate(${l.x} ${l.y}) rotate(${l.turn})`} fill={DAY_COLORS[l.day]} stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
              {l.length > 80 && l.label && <text x={l.label.x} y={l.label.y + 5} textAnchor="middle" fontSize="13" fontWeight="600" fill={DAY_COLORS[l.day]} stroke="#fff" strokeWidth="4" paintOrder="stroke">{formatKm(l.km)}</text>}
            </g>
          ))}
        </svg>
      )}
      {names.map((n) => (
        <span key={n.id} aria-hidden className={`pointer-events-none absolute rounded-full bg-paper/90 px-2 text-[13px] leading-5 whitespace-nowrap ${n.id === picked ? "z-20 font-bold" : ""}`} style={{ left: n.x, top: n.y, transform: "translate(-50%, -50%)" }}>{n.text}</span>
      ))}
      {pins.map((p) => (
        <button key={p.id} type="button" aria-pressed={p.id === picked} aria-label={`${p.day + 1}일차 ${p.order}번째 ${p.name}`} title={p.name} onClick={() => onPick(p.id)}
          className={`absolute flex items-center justify-center rounded-full border-2 border-white text-[14px] font-bold text-white shadow-card transition-[scale] motion-reduce:transition-none ${p.id === picked ? "z-20 scale-130" : "z-10 hover:scale-110"}`}
          style={{ left: p.x - R, top: p.y - R, width: 2 * R, height: 2 * R, background: DAY_COLORS[p.day] }}>
          {days.length > 1 ? `${p.day + 1}-${p.order}` : p.order}
        </button>
      ))}
      <div role="group" aria-label="지도 크기" className="absolute top-2 right-2 z-30 divide-y divide-line overflow-hidden rounded-xl border border-line">
        <button type="button" aria-label="지도 확대" disabled={!now || now.z >= tiles.maxZoom} onClick={() => zoom(1)} className={button}>+</button>
        <button type="button" aria-label="지도 축소" disabled={!now || now.z <= tiles.minZoom} onClick={() => zoom(-1)} className={button}>−</button>
        {view && <button type="button" onClick={() => setView(null)} className={`${button} text-xs`}>전체<span className="sr-only"> 코스 보기</span></button>}
      </div>
      <a href={tiles.creditUrl} target="_blank" rel="noreferrer" className="absolute right-0 bottom-0 z-30 rounded-tl-lg bg-paper/85 px-2 text-[11px] leading-5 text-sub">{tiles.credit}<span className="sr-only">, 새 창</span></a>
    </div>
  );
}
