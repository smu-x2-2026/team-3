"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Place, PlanDay } from "../lib/plan";
import type { Need } from "../lib/recommend";
import { DAY_COLORS } from "./format";
import { photoNote, PlacePhoto } from "./place-photo";
import { SketchMap } from "./sketch-map";
import { TileMap } from "./tile-map";

export type ShownDay = PlanDay & { index: number };

// 네이버 지도 v3에서 쓰는 것만 적었다.
type Overlay = { setMap(map: unknown): void };
type Marker = Overlay & { setIcon(icon: object): void; setZIndex(z: number): void };
type NaverMaps = {
  Map: new (el: HTMLElement, options: object) => { fitBounds(bounds: unknown, margin?: object): void; panTo(spot: unknown): void };
  LatLng: new (lat: number, lng: number) => unknown;
  LatLngBounds: new (sw: unknown, ne: unknown) => unknown;
  Marker: new (options: object) => Marker;
  Event: { addListener(target: unknown, name: string, listener: () => void): unknown };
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

// KEY가 있으면 네이버 지도를, 없거나 인증에 실패하면 오픈스트리트맵을 보여 준다. 인터넷이 끊겨 그것도 안 되면 약도를 보여 준다.
// 번호를 누르면 그 장소를 고르고(onPick), 고른 장소는 번호가 커지고 지도 아래에 소개가 나온다.
type Props = { days: ShownDay[]; clientId: string; needs: Need[]; picked: number | null; onPick: (id: number | null) => void };

export function RouteMap({ days, clientId, needs, picked, onPick }: Props) {
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [big, setBig] = useState(false);
  const filled = days.filter((d) => d.places.length);
  if (!filled.length) return <p className="flex h-60 items-center justify-center rounded-2xl bg-chip text-sub">장소를 추가해 주세요</p>;
  const stops = filled.flatMap((d) => d.places.map((place, i) => ({ place, label: `${d.index + 1}일차 ${i + 1}번째` })));
  const at = stops.findIndex((s) => s.place.id === picked);
  const stop = stops[at];
  const step = "min-h-10 rounded-full px-3 text-sm hover:bg-chip disabled:text-faint";
  const course = filled.map((d) => d.places.map((p) => p.id).join()).join("/"); // 코스가 바뀌면 지도를 처음 크기로 되돌린다
  const naver = clientId && !failed;
  const map = (wide: boolean) => offline ? <SketchMap key={course} days={filled} picked={picked} onPick={onPick} />
    : <TileMap key={course} days={filled} picked={picked} big={wide} onPick={onPick} onFail={() => setOffline(true)} />;
  // 번호를 가리지 않게 지도 아래에 두고, 화면이 밀리지 않게 높이를 늘 같게 한다.
  const panel = (
    <div aria-live="polite" className="mt-2 flex h-36 flex-col justify-center rounded-2xl border border-line bg-paper/80 p-2">
      {!stop ? (
        <div className="text-center">
          <p className="mb-2 text-sm text-sub">지도의 번호를 눌러 보세요</p>
          <button type="button" onClick={() => onPick(stops[0]!.place.id)} className="min-h-11 rounded-full fill-sky px-5 hover:brightness-95">순서대로 둘러보기</button>
        </div>
      ) : (
        <>
          <PlacePopup key={stop.place.id} place={stop.place} needs={needs} onClose={() => onPick(null)} />
          <div className="mt-1 flex items-center justify-between border-t border-line pt-1">
            <button type="button" disabled={at === 0} onClick={() => onPick(stops[at - 1]!.place.id)} className={step}>← 이전<span className="sr-only"> 장소</span></button>
            <span className="text-sm text-sub">{stop.label}</span>
            <button type="button" disabled={at === stops.length - 1} onClick={() => onPick(stops[at + 1]!.place.id)} className={step}>다음<span className="sr-only"> 장소</span> →</button>
          </div>
        </>
      )}
    </div>
  );
  return (
    <>
      {!naver ? <div className="relative">{map(false)}{!offline && <button type="button" onClick={() => setBig(true)} className="absolute top-[8px] left-[8px] z-30 min-h-[40px] rounded-xl border border-line bg-paper px-[12px] text-[14px] hover:bg-chip">크게 보기</button>}</div>
        : <NaverMap days={filled} clientId={clientId} picked={picked} onPick={onPick} onFail={() => setFailed(true)} />}
      {panel}
      {big && <BigMap onClose={() => setBig(false)}>{map(true)}{panel}</BigMap>}
    </>
  );
}

// 화면 가득 보는 지도. Esc나 닫기로 돌아온다.
function BigMap({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} aria-label="지도 크게 보기" onClose={onClose} className="m-auto h-[96dvh] max-h-none w-[min(1200px,96vw)] max-w-none overflow-hidden rounded-3xl bg-paper p-3 text-ink backdrop:bg-black/50">
      <div className="flex h-full flex-col">
        <div className="mb-2 flex items-center justify-between pl-2">
          <h2 className="text-lg font-bold">코스 지도</h2>
          <button type="button" autoFocus onClick={() => dialog.current?.close()} className="min-h-11 rounded-full bg-chip px-5 hover:bg-line">닫기</button>
        </div>
        <div className="flex min-h-0 grow flex-col [&>:first-child]:min-h-0 [&>:first-child]:grow [&>:first-child]:rounded-2xl">{children}</div>
      </div>
    </dialog>
  );
}

type PopupProps = { place: Place; needs: Need[]; onClose: () => void };

function PlacePopup({ place, needs, onClose }: PopupProps) {
  const ok = needs.filter((n) => place.needs[n.id]?.status === "확인됨").map((n) => n.label);
  return (
    <div className="pop flex min-w-0 items-center gap-3">
      <div className="w-20 shrink-0 overflow-hidden rounded-xl text-xs"><PlacePhoto place={place} /></div>
      <div className="min-w-0 grow">
        <p className="truncate font-bold">{place.name}</p>
        <p className="truncate text-xs text-sub">{ok.length ? `있음: ${ok.join(", ")}` : "편의시설 미확인"}</p>
        <p className="text-xs break-keep text-sub">{photoNote(place)}</p>
      </div>
      <button type="button" aria-label="장소 소개 닫기" onClick={onClose} className="size-10 shrink-0 self-start rounded-full text-xl hover:bg-chip">×</button>
    </div>
  );
}

function pinIcon(maps: NaverMaps, text: string, color: string, on: boolean) {
  const size = on ? 42 : 32;
  return {
    content: `<div style="width:${size}px;height:${size}px;border-radius:50%;border:2px solid #fff;background:${color};color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:${(text.length > 1 ? 12 : 15) + (on ? 3 : 0)}px">${text}</div>`,
    anchor: new maps.Point(size / 2, size / 2),
  };
}

type NaverProps = { days: ShownDay[]; clientId: string; picked: number | null; onPick: (id: number) => void; onFail: () => void };

function NaverMap({ days, clientId, picked, onPick, onFail }: NaverProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<InstanceType<NaverMaps["Map"]> | null>(null);
  const fail = useRef(onFail);
  const pick = useRef(onPick);
  const [pins, setPins] = useState<{ id: number; show: (on: boolean) => void; center: () => void }[]>([]);

  useEffect(() => { pick.current = onPick; }, [onPick]);

  useEffect(() => {
    const f = () => fail.current();
    failures.add(f);
    return () => { failures.delete(f); };
  }, []);

  useEffect(() => {
    let gone = false;
    const overlays: Overlay[] = [];
    const made: typeof pins = [];
    loadNaver(clientId).then((maps) => {
      if (gone || !box.current) return;
      const all = days.flatMap((d) => d.places);
      const lats = all.map((p) => p.lat), lngs = all.map((p) => p.lng);
      const at = (p: { lat: number; lng: number }) => new maps.LatLng(p.lat, p.lng);
      map.current ??= new maps.Map(box.current, { center: at(all[0]!), zoom: 14, scrollWheel: false, zoomControl: true });
      for (const d of days) {
        const color = DAY_COLORS[d.index]!;
        overlays.push(new maps.Polyline({ map: map.current, path: d.places.map(at), strokeColor: color, strokeWeight: 4, strokeOpacity: 0.7 }));
        d.places.forEach((p, i) => {
          const text = `${days.length > 1 ? `${d.index + 1}-` : ""}${i + 1}`;
          const marker = new maps.Marker({ map: map.current, position: at(p), title: p.name, icon: pinIcon(maps, text, color, false) });
          maps.Event.addListener(marker, "click", () => pick.current(p.id));
          overlays.push(marker);
          made.push({ id: p.id, show: (on) => { marker.setIcon(pinIcon(maps, text, color, on)); marker.setZIndex(on ? 10 : 1); }, center: () => map.current?.panTo(at(p)) });
        });
      }
      setPins(made);
      const pad = 0.0015; // 장소가 하나뿐이어도 너무 크게 보이지 않게 한다.
      map.current.fitBounds(new maps.LatLngBounds(
        new maps.LatLng(Math.min(...lats) - pad, Math.min(...lngs) - pad), new maps.LatLng(Math.max(...lats) + pad, Math.max(...lngs) + pad),
      ), { top: 30, right: 30, bottom: 30, left: 30 });
    }).catch(() => { if (!gone) fail.current(); });
    return () => { gone = true; overlays.forEach((o) => o.setMap(null)); };
  }, [days, clientId]);

  // 고른 번호만 크게 하고 그곳으로 옮겨 간다. 지도를 다시 그리지 않아서 확대한 정도는 그대로다.
  useEffect(() => { pins.forEach((p) => { p.show(p.id === picked); if (p.id === picked) p.center(); }); }, [pins, picked]);

  return <div ref={box} role="region" aria-label="네이버 지도" className="h-[340px] overflow-hidden rounded-2xl bg-chip lg:h-[clamp(440px,56dvh,640px)]" />;
}
