import type { ReactNode } from "react";
import type { PlanChoice } from "../lib/plan";
import { formatDays } from "./format";
import { NeedSvg } from "./need-icon";
import type { Options } from "./planner";

type Props = { choice: PlanChoice; change: (part: Partial<PlanChoice>) => void; options: Options };

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function Title({ children }: { children: ReactNode }) {
  return <h1 data-title tabIndex={-1} className="text-2xl leading-snug font-bold tracking-tight sm:text-3xl">{children}</h1>;
}

// 휴대폰에서는 이름이 위에, PC에서는 왼쪽에 온다.
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="mt-10 sm:mt-12 sm:flex sm:gap-5">
      <h2 className="mb-4 shrink-0 text-lg font-bold sm:mb-0 sm:w-20 sm:pt-2.5">{label}</h2>
      <div className="min-w-0 grow">{children}</div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-12 rounded-full px-4 ${on ? "bg-lime font-bold text-ink" : "bg-chip text-sub hover:bg-line"}`}>
      {children}
    </button>
  );
}

export function TripStep({ choice, change, options }: Props) {
  return (
    <>
      <Title>어떻게 여행하시나요?</Title>
      <Row label="기간">
        <div className="flex flex-wrap gap-2.5">
          {Array.from({ length: options.maxDays }, (_, i) => i + 1).map((d) => (
            <Chip key={d} on={choice.days === d} onClick={() => change({ days: d })}>{formatDays(d)}</Chip>
          ))}
        </div>
      </Row>
      <Row label="이동">
        <div className="flex flex-wrap gap-2.5">
          {options.transports.map((t) => <Chip key={t} on={choice.transport === t} onClick={() => change({ transport: t })}>{t}</Chip>)}
        </div>
      </Row>
    </>
  );
}

export function NeedsStep({ choice, change, options }: Props) {
  return (
    <>
      <Title>필요한 편의시설을 알려 주세요</Title>
      <Row label="접근성">
        <div className="grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-6">
          {options.needs.map((n) => {
            const on = choice.needs.includes(n.id);
            return (
              <button key={n.id} type="button" aria-pressed={on} onClick={() => change({ needs: toggle(choice.needs, n.id) })}
                className="group flex flex-col items-center gap-2 rounded-2xl text-sm font-bold text-green">
                <span className={`flex size-17 items-center justify-center rounded-full border-2 border-green ${on ? "bg-green text-white" : "bg-white group-hover:bg-lime-soft"}`}>
                  <NeedSvg id={n.id} className="size-8" />
                </span>
                {n.label}
              </button>
            );
          })}
        </div>
        <button type="button" role="switch" aria-checked={choice.bars} onClick={() => change({ bars: !choice.bars })}
          className="mt-8 flex min-h-14 w-full items-center justify-between rounded-2xl bg-chip px-5 text-left font-bold sm:max-w-sm">
          술집도 코스에 포함
          <span aria-hidden className={`flex h-8 w-14 items-center rounded-full p-1 ${choice.bars ? "justify-end bg-green" : "bg-control"}`}>
            <span className="size-6 rounded-full bg-white" />
          </span>
        </button>
      </Row>
      <Row label="이동 거리">
        {choice.transport === "휠체어·도보" ? <p className="sm:pt-2.5">휠체어·도보는 {options.walkKm}km 안에서 골라요</p> : (
          <div className="space-y-1">
            {options.distances.map((d) => {
              const on = choice.distance === d.id;
              return (
                <button key={d.id} type="button" aria-pressed={on} onClick={() => change({ distance: d.id })}
                  className={`flex min-h-12 w-full items-center gap-3 text-left ${on ? "font-bold text-ink" : "text-sub"}`}>
                  <span aria-hidden className={`flex size-7 shrink-0 items-center justify-center rounded-full ${on ? "bg-lime" : "bg-line"}`}>
                    {on && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>}
                  </span>
                  {d.label}{d.km !== null && ` (${d.km}km 안)`}
                </button>
              );
            })}
          </div>
        )}
      </Row>
    </>
  );
}

export function InterestStep({ choice, change, options }: Props) {
  return (
    <>
      <Title>선호하는 테마를 선택해 주세요</Title>
      <div role="group" aria-label="테마" className="mt-10 grid grid-cols-2 gap-3 sm:mt-12 sm:grid-cols-4 sm:gap-4">
        {options.interests.map((i) => (
          <Chip key={i} on={choice.interests.includes(i)} onClick={() => change({ interests: toggle(choice.interests, i) })}>{i}</Chip>
        ))}
      </div>
    </>
  );
}
