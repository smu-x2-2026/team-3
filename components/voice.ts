"use client";

import { useSyncExternalStore } from "react";

// 브라우저에 들어 있는 읽어 주기 기능을 쓴다. KEY도 돈도 들지 않는다.
// 이 컴퓨터 안에서 읽는 목소리를 먼저 고른다. 없으면 브라우저 회사의 서버가 글을 소리로 바꿀 수 있다.
let now: string | null = null; // 지금 읽고 있는 것의 이름
let silent = false; // 읽어 달라고 했는데 소리가 나지 않았다
let turn = 0;
const watchers = new Set<() => void>();
const set = (key: string | null) => { now = key; watchers.forEach((w) => w()); };
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;
export const useSilent = () => useSyncExternalStore(watch, () => silent, () => false);
export const closeSilent = () => { silent = false; set(now); };
export const useSpeaking = () => useSyncExternalStore(watch, () => now, () => null);

export function hush() {
  turn++;
  if (canSpeak()) speechSynthesis.cancel();
  if (now !== null) set(null);
}

// 긴 글은 중간에 끊기는 브라우저가 있어서 문장마다 나눠 읽는다.
export function say(key: string, sentences: string[]) {
  hush();
  if (!sentences.length) return;
  if (!canSpeak()) { silent = true; set(null); return; }
  const mine = turn;
  const korean = speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith("ko"));
  const voice = korean.find((v) => v.localService) ?? korean[0];
  let started = false;
  // 음성이 없는 브라우저는 시작하지도 않고 끝났다고 한다. 그때는 소리가 나지 않는다고 알려 준다.
  const end = () => { if (turn !== mine) return; silent = !started; set(null); };
  sentences.forEach((text, i) => {
    const line = new SpeechSynthesisUtterance(text);
    line.lang = "ko-KR";
    if (voice) line.voice = voice;
    line.onstart = () => { started = true; };
    if (i === sentences.length - 1) line.onend = end;
    line.onerror = end;
    speechSynthesis.speak(line);
  });
  set(key);
}
