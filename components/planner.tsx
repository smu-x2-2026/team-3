"use client";

import { useEffect, useRef, useState } from "react";
import type { Plan, PlanChoice, PlanResult } from "../lib/plan";
import type { Need } from "../lib/recommend";
import { InterestStep, NeedsStep, TripStep } from "./steps";
import { Result } from "./result";

export type Distance = { id: string; label: string; km: number | null };
export type Options = {
  mapClientId: string;
  needs: Need[];
  interests: string[];
  transports: string[];
  distances: Distance[];
  kinds: string[];
  mealInterest: string;
  maxDays: number;
  walkKm: number;
};
export type Answer = PlanResult;

const LAST = 3;

export function Planner(options: Options) {
  const [step, setStep] = useState(1);
  const [showResult, setShowResult] = useState(false);
  const [choice, setChoice] = useState<PlanChoice>({
    bars: false, days: 1, transport: options.transports[0]!, needs: [], distance: options.distances[0]!.id, interests: [],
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

  async function search(next = choice) {
    setShowResult(true);
    setAnswer(null);
    setError(null);
    try {
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const body = await response.json();
      if (response.ok) setAnswer(body);
      else setError(body.message);
    } catch {
      setError("연결이 끊겼어요. 웹이 켜져 있는지 확인하고 다시 눌러 주세요.");
    }
  }

  // 권하는 조건을 누르면 그 조건으로 바로 다시 찾는다.
  function apply(next: PlanChoice) {
    setChoice(next);
    window.scrollTo(0, 0);
    top.current?.querySelector<HTMLElement>("[data-title]")?.focus({ preventScroll: true });
    search(next);
  }

  const changePlan = (index: number, plan: Plan) =>
    setAnswer((old) => old && { ...old, plans: old.plans.map((p, i) => (i === index ? plan : p)) });

  if (showResult) {
    return (
      <main ref={top}>
        <Result choice={choice} options={options} answer={answer} error={error} onRetry={() => search()} onApply={apply} onChange={changePlan}
          onEdit={() => { setStep(1); setShowResult(false); }} />
      </main>
    );
  }

  const blocked = step === LAST && choice.interests.length === 0;
  return (
    <div className="min-h-screen sm:bg-linear-to-b sm:from-[#d3f26f] sm:to-white sm:to-70% sm:px-6 sm:py-8">
      <p className="mx-auto hidden max-w-[1000px] pb-6 text-2xl font-bold text-green sm:block">서울 모두코스</p>
      <main ref={top} className="mx-auto flex min-h-screen max-w-[1000px] flex-col bg-white sm:min-h-0 sm:rounded-[32px] sm:px-8 sm:py-6 sm:shadow-shell">
        <header className="px-5 pt-3">
          <div className="flex items-center justify-between">
            <button type="button" aria-label="이전" disabled={step === 1} onClick={() => setStep(step - 1)}
              className="-ml-3 flex size-12 items-center justify-center rounded-full hover:bg-chip disabled:invisible">
              <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12H4" /><path d="m11 19-7-7 7-7" /></svg>
            </button>
            <span className="text-sub"><span className="sr-only">{LAST}단계 중 {step}단계</span><span aria-hidden><strong className="text-green">{step}</strong> / {LAST}</span></span>
          </div>
          <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-lime transition-[width] motion-reduce:transition-none" style={{ width: `${(step / LAST) * 100}%` }} />
          </div>
        </header>

        <div className="grow px-5 pt-9 pb-10 sm:pt-12">
          {step === 1 && <TripStep choice={choice} change={change} options={options} />}
          {step === 2 && <NeedsStep choice={choice} change={change} options={options} />}
          {step === 3 && <InterestStep choice={choice} change={change} options={options} />}
        </div>

        <div className="sticky bottom-0 bg-white px-5 pt-3 pb-6 sm:static sm:pt-6">
          <button type="button" disabled={blocked} onClick={() => (step < LAST ? setStep(step + 1) : search())}
            className="mx-auto block min-h-15 w-full max-w-lg rounded-full bg-lime text-lg font-bold hover:bg-lime-hover disabled:bg-chip disabled:text-sub">
            {step < LAST ? "다음으로" : blocked ? "테마를 하나 이상 골라 주세요" : "추천 코스 보기"}
          </button>
        </div>
      </main>
    </div>
  );
}
