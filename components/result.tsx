"use client";

import { useState } from "react";
import type { Place, Plan, PlanChoice, PlanDay } from "../lib/plan";
import type { Need } from "../lib/recommend";
import { DAY_COLORS, formatDays, formatKm } from "./format";
import { KnownCourses } from "./known-courses";
import { NeedPill } from "./need-pill";
import type { Answer, Options } from "./planner";
import { SketchMap } from "./sketch-map";

type Props = {
  choice: PlanChoice;
  options: Options;
  answer: Answer | null;
  error: string | null;
  onRetry: () => void;
  onEdit: () => void;
};

const outline = "min-h-12 rounded-full border-2 border-green bg-white px-5 font-bold text-green hover:bg-green-soft";

export function Result({ choice, options, answer, error, onRetry, onEdit }: Props) {
  const [active, setActive] = useState(0);
  const plan = answer?.plans[active];
  const needs = options.needs.filter((n) => choice.needs.includes(n.id));
  const distance = options.distances.find((d) => d.id === choice.distance)!;
  const pills = [
    formatDays(choice.days), choice.transport,
    choice.transport === "휠체어·도보" ? `직선 ${options.walkKm}km 안` : `이동 거리 ${distance.level}`,
    ...choice.interests.map((i) => `★ ${i}`), ...needs.map((n) => n.label),
  ];

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h1 data-title tabIndex={-1} className="text-xl font-extrabold text-green">
          추천 코스{plan && ` ${answer!.plans.length}개`}
          <span className="ml-3 text-base font-semibold text-sub">{formatDays(choice.days)}</span>
        </h1>
        <button type="button" className={outline} onClick={onEdit}>조건 바꿔 다시 추천</button>
      </header>

      <div aria-live="polite">
        {!answer && !error && <p className="px-5 py-16 text-center text-xl">코스를 짜고 있어요…</p>}
        {error && (
          <div role="alert" className="m-5 rounded-2xl border-2 border-warn-line bg-warn-soft p-5 text-warn">
            <p className="mb-4 text-lg font-bold">{error}</p>
            <button type="button" className={outline} onClick={onRetry}>다시 찾기</button>
          </div>
        )}
      </div>

      {plan && <SketchMap days={plan.days} />}

      {answer && (
        <div className="px-5 pt-5">
          <ul aria-label="고른 조건" className="flex flex-wrap gap-2">
            {pills.map((p) => <li key={p} className="rounded-full bg-green-soft px-3 py-1 text-sm font-bold text-green">{p}</li>)}
          </ul>
          {answer.plans.length < 3 && (
            <div className="mt-4 rounded-2xl border-2 border-warn-line bg-warn-soft p-5 text-warn">
              <p className="text-lg font-bold">
                {answer.plans.length ? `조건에 맞는 장소가 적어서 코스를 ${answer.plans.length}개만 짰어요.` : "조건에 맞는 코스를 짜지 못했어요."}
              </p>
              <p>조건을 모두 채운 장소는 {answer.eligible}곳이에요.</p>
              {answer.hints.length > 0 ? (
                <ul className="mt-2 list-disc pl-6">{answer.hints.map((h) => <li key={h}>{h}</li>)}</ul>
              ) : <p className="mt-2">편의시설을 두 개 이상 줄이거나 관심사를 더 골라 보세요.</p>}
            </div>
          )}
          {plan && (
            <>
              <h2 className="mt-5 text-lg font-extrabold">코스 비교 <span className="text-base font-medium text-sub">조건을 채운 장소 {answer.eligible}곳에서 골랐어요</span></h2>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {answer.plans.map((p, i) => <PlanTab key={i} plan={p} index={i} on={i === active} onClick={() => setActive(i)} />)}
              </div>
              <p className="mt-5 text-sm text-sub">
                <b className="text-ok">초록색</b>은 내가 고른 시설이 출처에 있다고 적힌 곳이에요. 회색은 고르지 않은 시설이에요. 바뀌었을 수 있으니 가기 전에 운영 시간과 시설을 다시 확인하세요.
              </p>
            </>
          )}
        </div>
      )}

      {plan && (
        <div key={active} className="flex flex-col gap-4 px-5 py-4 md:flex-row md:overflow-x-auto">
          {plan.days.map((d, i) => (
            <DayColumn key={i} day={d} index={i} choice={choice} allNeeds={options.needs} />
          ))}
        </div>
      )}

      {answer && answer.known.length > 0 && <KnownCourses picks={answer.known} needs={needs} allNeeds={options.needs} />}
    </>
  );
}

function PlanTab({ plan, index, on, onClick }: { plan: Plan; index: number; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`rounded-2xl border-2 px-4 py-3 text-center ${on ? "border-green bg-green text-white" : "border-line hover:bg-surface"}`}>
      <strong className="block">{on && <span aria-hidden>✓ </span>}코스 {index + 1} · {plan.title}</strong>
      <span className={`block text-sm font-semibold ${on ? "text-lime" : "text-sub"}`}>{plan.interests.join(" + ")}</span>
      <span className={`block text-sm ${on ? "text-lime" : "text-sub"}`}>
        {plan.days.reduce((n, d) => n + d.places.length, 0)}곳 · {plan.days.map((d, i) => `${i + 1}일차 ${d.zone}`).join(" · ")}
      </span>
    </button>
  );
}

type DayProps = { day: PlanDay; index: number; choice: PlanChoice; allNeeds: Need[] };

function DayColumn({ day, index, choice, allNeeds }: DayProps) {
  const color = DAY_COLORS[index % DAY_COLORS.length];
  return (
    <section aria-label={`${index + 1}일차 일정`} className="rounded-[18px] border border-line bg-surface p-3 md:min-w-[330px] md:flex-1">
      <h3 className="mb-3 flex items-center gap-2 border-b-2 px-1 pb-3 font-extrabold" style={{ borderColor: color }}>
        <span className="rounded-full px-3 py-0.5 text-white" style={{ background: color }}>{index + 1}일차</span>
        {day.zone}
        <span className="ml-auto text-sm text-sub">{day.places.length}곳</span>
      </h3>
      <ol>
        {day.places.map((p, i) => {
          const next = day.places[i + 1];
          return (
            <li key={p.id}>
              <PlaceCard place={p} order={i + 1} color={color!} choice={choice} allNeeds={allNeeds} />
              {next && <Move from={p} to={next} km={day.km[i]!} transport={choice.transport} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function PlaceCard({ place, order, color, choice, allNeeds }: { place: Place; order: number; color: string; choice: PlanChoice; allNeeds: Need[] }) {
  const facts = allNeeds.flatMap((n) => place.needs[n.id]!.facts.map((f) => ({ ...f, label: n.label })));
  const source = facts[0]?.url;
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex gap-3 p-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl text-xl font-extrabold text-white" style={{ background: color }}>
          <span className="sr-only">방문 순서 </span>{order}
        </span>
        <div className="min-w-0">
          <h4 className="text-lg leading-snug font-extrabold">{place.name}</h4>
          <p className="text-sm text-sub">{place.address}</p>
          <p className="mt-1 text-sm font-bold text-green">{place.interests.join(" · ")}</p>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-1.5 px-3 pb-3 min-[340px]:grid-cols-2">
        {allNeeds.map((n) => <NeedPill key={n.id} label={n.label} status={place.needs[n.id]!.status} chosen={choice.needs.includes(n.id)} />)}
      </ul>
      {facts.length > 0 && (
        <details className="border-t border-line bg-surface px-3 py-1 text-sm">
          <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-green">자세한 기록 보기<span className="sr-only"> {place.name}</span></summary>
          <ul className="space-y-1 pb-2">
            {facts.map((f, i) => <li key={i}><b>{f.label}</b> · {f.text} <span className="text-sub">({f.checkedOn} 확인)</span></li>)}
          </ul>
        </details>
      )}
      <p className="flex flex-wrap gap-x-5 border-t border-line bg-surface px-3 text-sm font-bold text-green">
        {source && <a className="py-3 underline underline-offset-4" href={source} target="_blank" rel="noreferrer">출처 보기<span className="sr-only"> {place.name}, 새 창</span> <span aria-hidden>↗</span></a>}
        <a className="py-3 underline underline-offset-4" href={place.mapUrl} target="_blank" rel="noreferrer">지도에서 보기<span className="sr-only"> {place.name}, 새 창</span> <span aria-hidden>↗</span></a>
      </p>
    </article>
  );
}

function Move({ from, to, km, transport }: { from: Place; to: Place; km: number; transport: string }) {
  const point = (p: Place) => `${encodeURIComponent(p.name.replaceAll(",", " "))},${p.lat},${p.lng}`;
  return (
    <div className="mx-4 flex items-center justify-between gap-2 border-l-3 border-dashed border-green py-3 pl-3 text-sm">
      <span className="font-semibold text-sub">{transport}<br />직선 {formatKm(km)}</span>
      <a href={`https://map.kakao.com/link/from/${point(from)}/to/${point(to)}`} target="_blank" rel="noreferrer"
        className="flex min-h-11 items-center rounded-full border-2 border-green bg-white px-4 font-bold text-green hover:bg-lime">
        길찾기<span className="sr-only"> {from.name}에서 {to.name}, 새 창</span>&nbsp;<span aria-hidden>↗</span>
      </a>
    </div>
  );
}
