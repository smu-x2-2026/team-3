"use client";

import Image from "next/image";
import { useEffect, useSyncExternalStore } from "react";
import brand from "../data/brand.json";
import { BASIC, nextZoom, readComfort, ZOOMS, type Comfort } from "../lib/comfort";
import { canSpeak, closeSilent, hush, say, useSilent, useSpeaking } from "./voice";

const KEY = "befseoul-comfort";
let current: Comfort | null = null;
const watchers = new Set<() => void>();
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };

export function comfortNow(): Comfort {
  if (!current) {
    try { current = readComfort(localStorage.getItem(KEY)); } catch { current = BASIC; }
  }
  return current;
}
function change(part: Partial<Comfort>) {
  current = { ...comfortNow(), ...part };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* 저장이 막힌 브라우저에서는 이번에만 쓴다 */ }
  watchers.forEach((w) => w());
}
export const useComfort = () => useSyncExternalStore(watch, comfortNow, () => BASIC);

// 음성 안내를 켠 사람에게만 저절로 읽어 준다.
export const guide = (...sentences: string[]) => { if (comfortNow().voice) say("guide", sentences); };

const icon = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
export const SpeakerIcon = ({ off = false }: { off?: boolean }) => (
  <svg aria-hidden {...icon} className="shrink-0"><path d="M11 5 6 9H3v6h3l5 4z" />{off ? <path d="m16 9 5 6M21 9l-5 6" /> : <path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" />}</svg>
);

// 누르면 읽고, 읽는 중에 다시 누르면 멈춘다.
export function Listen({ id, text, label, name, className }: { id: string; text: () => string[]; label: string; name: string; className: string }) {
  const on = useSpeaking() === id;
  return (
    <button type="button" aria-pressed={on} onClick={() => (on ? hush() : say(id, text()))} className={`inline-flex items-center justify-center gap-1.5 ${className}`}>
      <SpeakerIcon off={on} />{on ? "멈추기" : label}<span className="sr-only"> {name}</span>
    </button>
  );
}

// 모든 화면 맨 위에 있는 띠. 글자를 키워도 이 띠의 버튼은 커지지 않아서 늘 한 줄에 들어간다.
// 추천 코스 화면에는 "코스 듣기"가 있어서 음성 안내 버튼을 두지 않는다.
// 로고를 누르면 고른 것을 모두 비우고 첫 화면으로 간다.
export function TopBar({ voice = true, onHome }: { voice?: boolean; onHome: () => void }) {
  const comfort = useComfort();
  const silent = useSilent();
  useEffect(() => { if (canSpeak()) speechSynthesis.getVoices(); }, []); // 목소리 목록은 한 번 불러야 준비된다
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--zoom", String(comfort.zoom));
    root.toggleAttribute("data-big", comfort.zoom > 1);
    root.toggleAttribute("data-dark", comfort.dark);
  }, [comfort]);
  const button = "flex h-[44px] min-w-[44px] sm:h-[50px] sm:min-w-[50px] items-center justify-center gap-[6px] rounded-full border border-control px-[8px] text-[16px] sm:px-[16px] sm:text-[18px]";
  const plain = `${button} bg-paper hover:bg-chip disabled:text-control disabled:opacity-60`;
  const size = "flex h-[52px] min-w-[52px] items-center justify-center rounded-full border-2 border-control bg-paper font-bold hover:bg-chip disabled:text-control disabled:opacity-60 sm:h-[60px] sm:min-w-[68px]";
  const toggleVoice = () => {
    const voice = !comfort.voice;
    change({ voice });
    if (voice) guide("음성 안내를 켰어요.", "고를 때마다 읽어 드릴게요."); else hush();
  };
  return (
    <div className="mx-auto flex w-full max-w-[1840px] shrink-0 flex-wrap items-center justify-between gap-x-[12px] gap-y-[6px] px-[16px] py-[6px] sm:px-[32px]">
      <div className="flex min-w-0 items-center gap-[14px]">
        <button type="button" onClick={onHome} aria-label={`${brand.name}, 첫 화면으로`} title="첫 화면으로" className="shrink-0 rounded-xl">
        <Image src="/logo.png" alt="" width={246} height={220} unoptimized loading="eager" className="h-[46px] w-auto shrink-0 sm:h-[56px]" />
        </button>
        <span className="hidden truncate text-[18px] text-sub md:block">{brand.slogan}</span>
      </div>
      <div className="flex items-center gap-[6px]">
        <div role="group" aria-label="글자 크기" className="flex items-center gap-[4px]">
          <button type="button" aria-label="글자 작게" disabled={comfort.zoom === ZOOMS[0]} onClick={() => change({ zoom: nextZoom(comfort.zoom, -1) })} className={size}><span className="text-[19px] sm:text-[22px]">가−</span></button>
          <span aria-live="polite" className="hidden w-[64px] text-center text-[20px] sm:block"><span className="sr-only">글자 크기 </span>{Math.round(comfort.zoom * 100)}%</span>
          <button type="button" aria-label="글자 크게" disabled={comfort.zoom === ZOOMS.at(-1)} onClick={() => change({ zoom: nextZoom(comfort.zoom, 1) })} className={size}><span className="text-[24px] sm:text-[30px]">가+</span></button>
        </div>
        <button type="button" onClick={() => change({ dark: !comfort.dark })} aria-label={comfort.dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기"} className={plain}>
          <svg aria-hidden {...icon} className="shrink-0">{comfort.dark ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></> : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />}</svg>
          <span className="hidden sm:inline">{comfort.dark ? "라이트 모드" : "다크 모드"}</span>
        </button>
        {voice && <button type="button" aria-pressed={comfort.voice} aria-label="음성 안내" onClick={toggleVoice} className={comfort.voice ? `${button} bg-brand text-white` : plain}>
          <SpeakerIcon off={!comfort.voice} /><span className="hidden sm:inline">음성 안내 {comfort.voice ? "켜짐" : "꺼짐"}</span>
        </button>}
      </div>
      {silent && (
        <div role="alert" className="fixed inset-x-4 bottom-5 z-50 mx-auto flex max-w-lg items-center gap-2 rounded-2xl bg-toast py-2 pr-2 pl-5 text-white">
          <span className="grow">이 브라우저에서는 소리가 나지 않아요. 크롬이나 엣지에서 열어 주세요.</span>
          <button type="button" aria-label="알림 닫기" className="size-11 shrink-0 text-xl" onClick={closeSilent}>×</button>
        </div>
      )}
    </div>
  );
}
