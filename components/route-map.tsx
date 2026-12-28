"use client";

import { useEffect, useRef, useState } from "react";
import type { PlanDay } from "../lib/plan";
import { DAY_COLORS } from "./format";
import { SketchMap } from "./sketch-map";

export type ShownDay = PlanDay & { index: number };

// 네이버 지도 v3에서 쓰는 것만 적었다.
type Overlay = { setMap(map: unknown): void };
type NaverMaps = {
  Map: new (el: HTMLElement, options: object) => { fitBounds(bounds: unknown, margin?: object): void };
  LatLng: new (lat: number, lng: number) => unknown;
  LatLngBounds: new (sw: unknown, ne: unknown) => unknown;
  Marker: new (options: object) => Overlay;
  Polyline: new (options: object) => Overlay;
  Point: new (x: number, y: number) => unknown;
};
declare global {
  interface Window { naver?: { maps?: NaverMaps }; navermap_authFailure?: () => void; onNaverMapReady?: () => void }
}

let loading: Promise<NaverMaps> | null = null;
const failures = new Set<() => void>();

function loadNaver(clientId: string): Promise<NaverMaps> {
  loading ??= new Promise((resolve, reject) => {
    window.onNaverMapReady = () => resolve(window.naver!.maps!);
    window.navermap_authFailure = () => { failures.forEach((f) => f()); reject(new Error("네이버 지도 인증 실패")); };
    const script = document.createElement("script");
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(clientId)}&callback=onNaverMapReady`;
    script.onerror = () => reject(new Error("네이버 지도를 불러오지 못함"));
    document.head.append(script);
  });
  return loading;
}

// KEY가 있으면 네이버 지도를, 없거나 인증에 실패하면 약도를 보여 준다.
export function RouteMap({ days, clientId }: { days: ShownDay[]; clientId: string }) {
  const [failed, setFailed] = useState(false);
  const filled = days.filter((d) => d.places.length);
  if (!filled.length) return <p className="flex h-60 items-center justify-center rounded-2xl bg-chip text-sub">장소를 추가해 주세요</p>;
  if (!clientId || failed) return <SketchMap days={filled} />;
  return <NaverMap days={filled} clientId={clientId} onFail={() => setFailed(true)} />;
}

function NaverMap({ days, clientId, onFail }: { days: ShownDay[]; clientId: string; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<InstanceType<NaverMaps["Map"]> | null>(null);
  const fail = useRef(onFail);

  useEffect(() => {
    const f = () => fail.current();
    failures.add(f);
    return () => { failures.delete(f); };
  }, []);

  useEffect(() => {
    let gone = false;
    const overlays: Overlay[] = [];
    loadNaver(clientId).then((maps) => {
      if (gone || !box.current) return;
      const all = days.flatMap((d) => d.places);
      const lats = all.map((p) => p.lat), lngs = all.map((p) => p.lng);
      const at = (p: { lat: number; lng: number }) => new maps.LatLng(p.lat, p.lng);
      map.current ??= new maps.Map(box.current, { center: at(all[0]!), zoom: 14, scrollWheel: false });
      for (const d of days) {
        const color = DAY_COLORS[d.index]!;
        overlays.push(new maps.Polyline({ map: map.current, path: d.places.map(at), strokeColor: color, strokeWeight: 4, strokeOpacity: 0.7 }));
        d.places.forEach((p, i) => overlays.push(new maps.Marker({
          map: map.current, position: at(p), title: p.name,
          icon: {
            content: `<div style="width:32px;height:32px;border-radius:50%;border:2px solid #fff;background:${color};color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:${days.length > 1 ? 12 : 15}px">${days.length > 1 ? `${d.index + 1}-` : ""}${i + 1}</div>`,
            anchor: new maps.Point(16, 16),
          },
        })));
      }
      const pad = 0.0015; // 장소가 하나뿐이어도 너무 크게 보이지 않게 한다.
      map.current.fitBounds(new maps.LatLngBounds(
        new maps.LatLng(Math.min(...lats) - pad, Math.min(...lngs) - pad), new maps.LatLng(Math.max(...lats) + pad, Math.max(...lngs) + pad),
      ), { top: 30, right: 30, bottom: 30, left: 30 });
    }).catch(() => { if (!gone) fail.current(); });
    return () => { gone = true; overlays.forEach((o) => o.setMap(null)); };
  }, [days, clientId]);

  return <div ref={box} role="region" aria-label="네이버 지도" className="h-[340px] overflow-hidden rounded-2xl bg-chip lg:h-[440px]" />;
}
