"use client";

import { useEffect, useRef, useState } from "react";
import type { PlanChoice, PlanResult } from "../lib/plan";
import type { Need, Pick } from "../lib/recommend";
import { formatDays } from "./format";
import { InterestStep, NeedsStep, TripStep } from "./steps";
import { Result } from "./result";

export type Distance = { id: string; level: string; label: string; hint: string };
export type Options = {
  needs: Need[];
  interests: string[];
  transports: string[];
  distances: Distance[];
  maxDays: number;
  walkKm: number;
};
export type Answer = PlanResult & { known: Pick[] };

const LAST = 3;

export function Planner(options: Options) {
  const [step, setStep] = useState(1);
  const [showResult, setShowResult] = useState(false);
  const [choice, setChoice] = useState<PlanChoice>({
    days: 1, transport: options.transports[0]!, needs: [], distance: options.distances[0]!.id, interests: [],
  });
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLElement>(null);
  const first = useRef(true);
  const change = (part: Partial<PlanChoice>) => setChoice({ ...choice, ...part });

  // 화면이 바뀌면 제목으로 옮겨서 화면 낭독기와 키보드 사용자가 처음부터 볼 수 있게 한다.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    top.current?.querySelector<HTMLElement>("[data-title]")?.focus({ preventScroll: true });
  }, [step, showResult]);

  async function search() {
    setShowResult(true);
    setAnswer(null);
    setError(null);
    try {
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(choice),
      });
      const body = await response.json();
      if (response.ok) setAnswer(body);
      else setError(body.message);
    } catch {
      setError("연결이 끊겼어요. 웹이 켜져 있는지 확인하고 다시 눌러 주세요.");
    }
  }

  const shell = "mx-auto flex w-full flex-col bg-white sm:rounded-[26px] sm:border sm:border-green/10 sm:shadow-shell";

  if (showResult) {
    return (
      <div className="min-h-screen sm:px-4 sm:py-5">
        <main ref={top} className={`${shell} min-h-screen max-w-[1600px] overflow-hidden sm:min-h-0`}>
          <Result choice={choice} options={options} answer={answer} error={error} onRetry={search}
            onEdit={() => { setStep(1); setShowResult(false); }} />
        </main>
      </div>
    );
  }

  const blocked = step === LAST && choice.interests.length === 0;
  return (
    <div className="min-h-screen sm:px-4 sm:py-5">
      <main ref={top} className={`${shell} min-h-screen max-w-[560px] sm:min-h-[calc(100vh-2.5rem)]`}>
        <header className="flex items-center justify-between px-4 pt-4 pb-2">
          <button type="button" aria-label="이전 단계로 이동" disabled={step === 1} onClick={() => setStep(step - 1)}
            className="flex size-12 items-center justify-center rounded-full hover:bg-chip disabled:opacity-25">
            <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
          </button>
          <span className="text-lg font-extrabold text-green">서울 모두코스</span>
          <span className="w-12 text-right font-bold text-sub"><span className="sr-only">{LAST}단계 중 {step}단계</span><span aria-hidden><strong className="text-green">{step}</strong> / {LAST}</span></span>
        </header>
        <div aria-hidden className="mx-5 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-lime transition-[width] motion-reduce:transition-none" style={{ width: `${(step / LAST) * 100}%` }} />
        </div>

        <div className="grow px-5 pt-5 pb-8">
          {step === 1 && <TripStep choice={choice} change={change} options={options} />}
          {step === 2 && <NeedsStep choice={choice} change={change} options={options} />}
          {step === 3 && <InterestStep choice={choice} change={change} options={options} />}
        </div>

        <div className="sticky bottom-0 border-t border-line bg-white px-5 pt-3 pb-5 sm:rounded-b-[26px]">
          {blocked && <p id="why-blocked" className="mb-2 text-center text-sm text-sub">관심사를 하나 이상 골라 주세요.</p>}
          <button type="button" disabled={blocked} aria-describedby={blocked ? "why-blocked" : undefined}
            onClick={() => (step < LAST ? setStep(step + 1) : search())}
            className="min-h-15 w-full rounded-full bg-lime text-lg font-extrabold text-green hover:bg-lime-hover disabled:bg-line disabled:text-sub">
            {step < LAST ? "다음으로" : `추천 코스 보기 (${formatDays(choice.days)})`}
          </button>
        </div>
      </main>
    </div>
  );
}
