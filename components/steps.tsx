import type { ReactNode } from "react";
import type { PlanChoice } from "../lib/plan";
import { formatDays } from "./format";
import type { Options } from "./planner";

type Props = { choice: PlanChoice; change: (part: Partial<PlanChoice>) => void; options: Options };

const ICONS: Record<string, ReactNode> = {
  lift: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="m9 10 3-3 3 3" /><path d="m9 14 3 3 3-3" /></>,
  toilet: <><circle cx="11" cy="5" r="2" /><path d="M9 9h4l2 5h3" /><path d="M9 11a4 4 0 1 0 5.5 5.5" /></>,
  step: <><path d="M3 18h18" /><path d="M5 12h12" /><path d="m13 8 4 4-4 4" /></>,
  wheelchairRental: <><circle cx="9" cy="17" r="3" /><circle cx="17" cy="17" r="3" /><path d="M5 6h3l2 8h7" /></>,
  nursing: <><circle cx="12" cy="7" r="3" /><path d="M7 20v-4a5 5 0 0 1 10 0v4" /></>,
  strollerRental: <><path d="M4 5h2l2 9h9a5 5 0 0 0-5-9v5H7" /><circle cx="9" cy="18" r="2" /><circle cx="16" cy="18" r="2" /></>,
};

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function Title({ children, desc }: { children: ReactNode; desc: ReactNode }) {
  return (
    <>
      <h1 data-title tabIndex={-1} className="text-[1.6rem] leading-tight font-extrabold tracking-tight">{children}</h1>
      <p className="mt-2 text-sub">{desc}</p>
    </>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="mt-7">
      <legend className="mb-3 text-lg font-bold">{label}{hint && <span className="ml-2 text-sm font-medium text-sub">{hint}</span>}</legend>
      {children}
    </fieldset>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-13 rounded-full border-2 px-3 py-2 font-bold ${on ? "border-green bg-lime text-green" : "border-transparent bg-chip text-sub hover:bg-line"}`}>
      {on && <span aria-hidden>✓ </span>}{children}
    </button>
  );
}

export function TripStep({ choice, change, options }: Props) {
  const stepper = "flex size-12 items-center justify-center rounded-full border-2 border-green text-2xl font-extrabold text-green hover:bg-lime-soft disabled:border-line disabled:bg-chip disabled:text-sub";
  return (
    <>
      <Title desc="고른 날수만큼 1일차부터 한 화면에 보여 드려요.">어떻게 여행하시나요?</Title>
      <Group label="여행 일수" hint={`1일 ~ ${options.maxDays}일`}>
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((d) => <Chip key={d} on={choice.days === d} onClick={() => change({ days: d })}>{formatDays(d)}</Chip>)}
        </div>
        <div className="mt-3 flex items-center justify-between rounded-2xl border-2 border-line bg-surface px-4 py-3">
          <span className="font-bold text-sub">직접 선택</span>
          <div className="flex items-center gap-3">
            <button type="button" className={stepper} aria-label="여행 일수 하루 줄이기" disabled={choice.days <= 1} onClick={() => change({ days: choice.days - 1 })}>−</button>
            <span aria-live="polite" className="min-w-12 text-center text-lg font-extrabold text-green">{choice.days}일</span>
            <button type="button" className={stepper} aria-label="여행 일수 하루 늘리기" disabled={choice.days >= options.maxDays} onClick={() => change({ days: choice.days + 1 })}>+</button>
          </div>
        </div>
      </Group>
      <Group label="이동수단">
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-3">
          {options.transports.map((t) => <Chip key={t} on={choice.transport === t} onClick={() => change({ transport: t })}>{t}</Chip>)}
        </div>
      </Group>
    </>
  );
}

export function NeedsStep({ choice, change, options }: Props) {
  const walking = choice.transport === "휠체어·도보";
  return (
    <>
      <Title desc="고른 시설이 모두 확인된 장소로만 코스를 짜요. 필요 없으면 그냥 넘어가세요.">어떤 편의시설이 필요하신가요?</Title>
      <Group label="접근성 조건" hint="여러 개 고를 수 있어요">
        <div className="grid grid-cols-2 gap-3">
          {options.needs.map((n) => {
            const on = choice.needs.includes(n.id);
            return (
              <button key={n.id} type="button" aria-pressed={on} onClick={() => change({ needs: toggle(choice.needs, n.id) })}
                className={`flex min-h-18 items-center gap-3 rounded-2xl border-2 p-3 text-left font-bold ${on ? "border-green bg-lime-soft text-green" : "border-line hover:bg-surface"}`}>
                <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-green ${on ? "bg-green text-white" : "text-green"}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICONS[n.id]}</svg>
                </span>
                {n.label}
              </button>
            );
          })}
        </div>
      </Group>
      <Group label="이동 가능 거리">
        {walking ? (
          <p className="rounded-2xl bg-green-soft p-4 text-green">이동수단으로 &lsquo;휠체어·도보&rsquo;를 골라서, 다음 장소까지 직선 {options.walkKm}km 안에서만 짜요.</p>
        ) : (
          <div className="space-y-3">
            {options.distances.map((d) => {
              const on = choice.distance === d.id;
              return (
                <button key={d.id} type="button" aria-pressed={on} onClick={() => change({ distance: d.id })}
                  className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left ${on ? "border-green bg-green-soft" : "border-line hover:bg-surface"}`}>
                  <span aria-hidden className={`flex size-7 shrink-0 items-center justify-center rounded-full font-extrabold text-green ${on ? "border-2 border-green bg-lime" : "bg-line"}`}>{on && "✓"}</span>
                  <span><strong className="block">{d.level} · {d.label}</strong><span className="block text-sm text-sub">{d.hint}</span></span>
                </button>
              );
            })}
          </div>
        )}
      </Group>
    </>
  );
}

export function InterestStep({ choice, change, options }: Props) {
  return (
    <>
      <Title desc={`고른 관심사에 맞는 장소로 ${formatDays(choice.days)} 코스를 최대 3개 짜요.`}>어떤 관심사로 코스를 짤까요?</Title>
      <Group label="관심사" hint="여러 개 고를 수 있어요">
        <div className="grid grid-cols-2 gap-3">
          {options.interests.map((i) => (
            <Chip key={i} on={choice.interests.includes(i)} onClick={() => change({ interests: toggle(choice.interests, i) })}>{i}</Chip>
          ))}
        </div>
      </Group>
    </>
  );
}
