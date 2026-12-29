"use client";

import { useEffect, useRef, useState } from "react";
import type { Plan, PlanChoice, PlanResult } from "../lib/plan";
import type { Need } from "../lib/recommend";
import lines from "../data/mascot-lines.json";
import { fill } from "../lib/talk";
import { guide, TopBar } from "./comfort";
import { Onsudal, Speech } from "./onsudal";
import { Result } from "./result";
import { InterestStep, NeedsStep, TripStep } from "./steps";
import { hush } from "./voice";

export type Distance = { id: string; label: string; km: number | null };
export type Options = {
  mapClientId: string;
  needs: Need[];
  interests: string[];
  transports: string[];
  distances: Distance[];
  kinds: string[];
  mealInterest: string;
  sightOnlyNeeds: string[];
  maxDays: number;
  walkKm: number;
};
export type Answer = PlanResult;

const LAST = 3;
const EMPTY: PlanChoice = { bars: false, days: 0, transport: "", needs: [], distance: "", interests: [] }; // 아무것도 미리 고르지 않는다

export function Planner(options: Options) {
  const [step, setStep] = useState(1);
  const [glad, setGlad] = useState(false); // 골랐으면 웃고, 뺐으면 평소 얼굴이다
  const [reply, setReply] = useState(""); // 방금 고른 것을 듣고 온수달이 하는 대답
  const [showResult, setShowResult] = useState(false);
  const [slide, setSlide] = useState(""); // 화면이 밀려 오는 방향. 처음 열었을 때는 움직이지 않는다
  const [choice, setChoice] = useState<PlanChoice>(EMPTY);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLElement>(null);
  const first = useRef(true);
  const change = (part: Partial<PlanChoice>, said: string, on = true) => {
    setChoice({ ...choice, ...part });
    setGlad(on);
    const answer = fill(on ? lines.on : lines.off, { label: said });
    setReply(answer);
    guide(answer);
  };

  // 화면이 바뀌면 제목으로 옮겨서 화면 낭독기와 키보드 사용자가 처음부터 볼 수 있게 한다.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    top.current?.querySelector<HTMLElement>("[data-title]")?.focus({ preventScroll: true });
    if (showResult) hush(); else guide(`${LAST}단계 중 ${step}단계.`, lines.steps[step - 1]!.question);
  }, [step, showResult]);

  function go(to: number) {
    setSlide(to > step ? "slide-next" : "slide-prev");
    setReply("");
    setStep(to);
  }

  function home() {
    hush();
    go(1);
    setChoice(EMPTY);
    setAnswer(null);
    setError(null);
    setShowResult(false);
  }

  async function search(wanted = choice) {
    // 휠체어·도보는 이동 거리를 묻지 않는다. 비워 두면 서버가 받지 않아서 가장 가까운 것으로 채워 보낸다.
    const next = { ...wanted, distance: wanted.distance || options.distances[0]!.id };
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
      <div className="overflow-x-clip">
        <TopBar voice={false} onHome={home} />
        <main ref={top} className="slide-next">
        <Result choice={choice} options={options} answer={answer} error={error} onRetry={() => search()} onApply={apply} onChange={changePlan}
          onEdit={() => { setSlide("slide-prev"); setReply(""); setStep(1); setShowResult(false); }} />
        </main>
      </div>
    );
  }

  // 꼭 골라야 하는데 아직 고르지 않은 것
  const missing = step === 1 ? (choice.days ? (choice.transport ? "" : "이동 방법을 골라 주세요") : choice.transport ? "기간을 골라 주세요" : "기간과 이동을 골라 주세요")
    : step === 2 ? (choice.distance || choice.transport === "휠체어·도보" ? "" : "이동 거리를 골라 주세요")
    : choice.interests.length ? "" : "테마를 하나 이상 골라 주세요";
  const { lead, question } = lines.steps[step - 1]!;
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar onHome={home} />
      <main ref={top} className="mx-auto flex w-full max-w-[1840px] grow flex-col sm:my-auto sm:w-[calc(100%-3rem)] sm:grow-0 sm:rounded-[32px] sm:border sm:border-paper sm:bg-paper/70 sm:px-8 sm:py-5 sm:shadow-shell">
        <header className="flex items-center gap-3 px-5">
          <button type="button" aria-label="이전" disabled={step === 1} onClick={() => go(step - 1)}
            className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-chip disabled:hidden">
            <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12H4" /><path d="m11 19-7-7 7-7" /></svg>
          </button>
          <div aria-hidden className="h-1.5 grow overflow-hidden rounded-full bg-line">
            <div className="fill-blend h-full rounded-full transition-[width] motion-reduce:transition-none" style={{ width: `${(step / LAST) * 100}%` }} />
          </div>
          <span className="flex min-h-11 items-center text-sub"><span className="sr-only">{LAST}단계 중 {step}단계</span><span aria-hidden>{step} / {LAST}</span></span>
        </header>

        <div className="grow overflow-x-clip px-5 pb-2 sm:pt-3">
          {/* 제목 자리에서 온수달이 묻고, 고를 때마다 윗줄로 대답한다. 줄 수가 같아서 아래 선택지가 밀리지 않는다. */}
          <div className="flex items-center gap-3.5 sm:gap-6">
            <div key={`${step}-${reply}`} className="hop w-16 shrink-0 sm:w-32"><Onsudal mood={reply && glad ? "happy" : "calm"} className="w-full" /></div>
            <Speech className="min-w-0 grow">
              <p className={`text-sub ${step === 1 ? "max-sm:min-h-[3em]" : "truncate"}`}>{reply || lead}</p>
              <h1 data-title tabIndex={-1} className="text-lg leading-snug font-bold tracking-tight sm:text-2xl">{question}</h1>
            </Speech>
          </div>
          {/* 흰 배경의 크기가 단계마다 달라지지 않게, 가장 긴 2단계를 보이지 않게 깔아 높이를 맞춘다. 휴대폰에는 흰 배경이 없어서 깔지 않는다. */}
          <div className="grid">
          <div aria-hidden inert className="invisible col-start-1 row-start-1 max-sm:hidden"><NeedsStep choice={{ ...choice, transport: "" }} change={() => {}} options={options} /></div>
          <div key={step} className={`col-start-1 row-start-1 min-w-0 ${step === 2 ? "" : "sm:self-center"} ${slide}`}>
            {step === 1 && <TripStep choice={choice} change={change} options={options} />}
            {step === 2 && <NeedsStep choice={choice} change={change} options={options} />}
            {step === 3 && <InterestStep choice={choice} change={change} options={options} />}
          </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-paper/85 px-5 pt-1 pb-3 backdrop-blur sm:static sm:bg-transparent sm:pt-4 sm:pb-1 sm:backdrop-blur-none">
          <button type="button" disabled={missing !== ""} onClick={() => (step < LAST ? go(step + 1) : search())}
            className="fill-blend mx-auto block min-h-14 w-full max-w-2xl rounded-full text-lg sm:text-xl font-bold hover:brightness-95 disabled:bg-chip disabled:font-normal disabled:text-sub">
            {missing || (step < LAST ? "다음으로" : "추천 코스 보기")}
          </button>
        </div>
      </main>
    </div>
  );
}
