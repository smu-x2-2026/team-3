"use client";

import { useMemo, useState } from "react";
import { addPlace, hasPlace, movePlace, removePlace } from "../lib/edit-plan";
import { naverRoute } from "../lib/naver";
import type { Place, Plan, PlanChoice, PlanDay } from "../lib/plan";
import type { Need } from "../lib/recommend";
import { AddPlace } from "./add-place";
import { DAY_COLORS, formatDays, formatKm } from "./format";
import { NeedIcons, NeedSvg } from "./need-icon";
import { PlacePhoto } from "./place-photo";
import type { Answer, Options } from "./planner";
import { RouteMap } from "./route-map";

type Props = {
  choice: PlanChoice;
  options: Options;
  answer: Answer | null;
  error: string | null;
  onRetry: () => void;
  onApply: (choice: PlanChoice) => void;
  onChange: (index: number, plan: Plan) => void;
  onEdit: () => void;
};

const outline = "min-h-11 rounded-full border border-control bg-white px-5 font-bold hover:bg-chip";

export function Result({ choice, options, answer, error, onRetry, onApply, onChange, onEdit }: Props) {
  const [active, setActive] = useState(0);
  const [day, setDay] = useState<number | null>(null); // null이면 전체
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<{ day: number; kind: string | null } | null>(null); // 장소를 추가할 날과 먼저 보여 줄 종류
  const [done, setDone] = useState<{ text: string; index: number; before: Plan; focus: boolean } | null>(null); // 방금 한 일. 되돌릴 수 있다
  const plan = answer?.plans[active];
  const shown = useMemo(() => plan?.days.map((d, index) => ({ ...d, index })).filter((d) => day === null || d.index === day) ?? [], [plan, day]);

  function remove(from: number, place: Place) {
    setDone({ text: `${place.name} 뺐어요`, index: active, before: plan!, focus: true });
    onChange(active, removePlace(plan!, from, place.id));
  }

  function add(to: number, place: Place) {
    const next = addPlace(plan!, to, place);
    const order = next.days[to]!.places.findIndex((p) => p.id === place.id) + 1;
    setDone({ text: `${order}번째에 넣었어요`, index: active, before: plan!, focus: false });
    onChange(active, next);
  }

  // 옮긴 뒤에도 같은 버튼을 이어서 누를 수 있게 한다. 끝에 닿아 버튼이 없어지면 반대쪽 버튼을 고른다.
  function move(on: number, place: Place, step: -1 | 1) {
    setDone(null);
    onChange(active, movePlace(plan!, on, place.id, step));
    requestAnimationFrame(() => {
      const button = document.getElementById(`move${step}-${place.id}`) ?? document.getElementById(`move${-step}-${place.id}`);
      button?.focus({ preventScroll: true });
      button?.closest("li")?.scrollIntoView({ block: "nearest" });
    });
  }

  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-10 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <h1 data-title tabIndex={-1} className="text-2xl font-bold tracking-tight sm:text-3xl">{formatDays(choice.days)} 추천 코스</h1>
        <div className="flex gap-2">
          <button type="button" aria-expanded={open} aria-controls="my-choice" className={outline} onClick={() => setOpen(!open)}>선택한 조건 <span aria-hidden>{open ? "▴" : "▾"}</span></button>
          <button type="button" className={outline} onClick={onEdit}>다시 고르기</button>
        </div>
      </header>

      <div id="my-choice" hidden={!open}><ChoicePanel choice={choice} options={options} /></div>

      <div aria-live="polite">
        {!answer && !error && <p className="py-24 text-center text-xl">코스를 짜고 있어요…</p>}
        {error && (
          <div role="alert" className="rounded-2xl bg-warn-soft p-5 text-warn">
            <p className="mb-4 text-lg font-bold">{error}</p>
            <button type="button" className={outline} onClick={onRetry}>다시 찾기</button>
          </div>
        )}
        {answer && answer.plans.length < 3 && (
          <div className="mb-5 rounded-2xl bg-warn-soft p-5 text-warn">
            <p className="text-lg font-bold">{answer.plans.length ? `조건에 맞는 코스가 ${answer.plans.length}개예요` : "조건에 맞는 코스가 없어요"}</p>
            {answer.hints.length > 0 ? (
              <>
                <p className="mt-1">이렇게 바꾸면 더 볼 수 있어요.</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {answer.hints.map((h) => (
                    <li key={h.text}>
                      <button type="button" className={`${outline} py-2 text-left text-ink`} onClick={() => { setActive(0); setDay(null); setDone(null); onApply(h.choice); }}>
                        {h.text} <span className="font-normal text-sub">코스 {h.count}개</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="mt-1">테마를 더 고르거나 편의시설을 줄여 보세요.</p>}
          </div>
        )}
      </div>

      {plan && (
        <>
          <div role="group" aria-label="코스 고르기" className="grid gap-3 md:grid-cols-3">
            {answer!.plans.map((p, i) => (
              <PlanTab key={i} plan={p} index={i} on={i === active} onClick={() => { setActive(i); setDay(null); setDone(null); }} />
            ))}
          </div>

          {plan.days.length > 1 && (
            <div role="group" aria-label="날짜 고르기" className="mt-5 flex flex-wrap gap-2">
              {[null, ...plan.days.keys()].map((d) => (
                <button key={d ?? "all"} type="button" aria-pressed={day === d} onClick={() => setDay(d)}
                  className={`min-h-11 rounded-full px-4 ${day === d ? "bg-green font-bold text-white" : "bg-chip text-sub hover:bg-line"}`}>
                  {d === null ? "전체" : `${d + 1}일차`}
                </button>
              ))}
            </div>
          )}

          <div className="mt-6 gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="mb-7 lg:order-2 lg:mb-0"><div className="lg:sticky lg:top-5"><RouteMap days={shown} clientId={options.mapClientId} /></div></div>
            <div className="space-y-9">
              {shown.map((d) => (
                <section key={`${active}-${d.index}`} aria-label={`${d.index + 1}일차`}>
                  <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
                    <i aria-hidden className="size-3.5 rounded-full" style={{ background: DAY_COLORS[d.index] }} />{d.index + 1}일차
                    <span className="text-base font-normal text-sub">{d.zone}</span>
                    <button type="button" onClick={() => setAdding({ day: d.index, kind: null })} className="ml-auto min-h-11 rounded-full bg-lime px-5 text-base hover:bg-lime-hover">
                      + 장소 추가<span className="sr-only"> {d.index + 1}일차</span>
                    </button>
                  </h2>
                  {choice.interests.includes(options.mealInterest) && !d.places.some((p) => p.kind === "식당") && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-surface py-3 pr-3 pl-5">
                      <p>{noFoodText(d, options.needs.filter((n) => choice.needs.includes(n.id)).map((n) => n.label))}</p>
                      <button type="button" className={outline} onClick={() => setAdding({ day: d.index, kind: "식당" })}>식당 찾기<span className="sr-only"> {d.index + 1}일차</span></button>
                    </div>
                  )}
                  {d.places.length === 0 && <p className="rounded-2xl bg-chip py-12 text-center text-sub">장소가 없어요</p>}
                  <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {d.places.map((p, i) => (
                      <PlaceCard key={p.id} place={p} order={i + 1} color={DAY_COLORS[d.index]!} choice={choice} needs={options.needs} next={d.places[i + 1]} km={d.km[i]} onRemove={() => remove(d.index, p)}
                        onMove={{ before: i > 0 ? () => move(d.index, p, -1) : null, after: i < d.places.length - 1 ? () => move(d.index, p, 1) : null }} />
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </div>
          {adding !== null && (
            <AddPlace title={`${adding.day + 1}일차에 장소 추가`} near={plan.days[adding.day]!.places} kinds={options.kinds} firstKind={adding.kind} bars={choice.bars} needs={options.needs} chosen={choice.needs}
              has={(id) => hasPlace(plan, id)} onClose={() => setAdding(null)}
              onAdd={(p) => add(adding.day, p)} />
          )}
          {done && (
            <div role="status" className="fixed inset-x-4 bottom-5 z-10 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-ink py-2 pr-2 pl-5 text-white">
              <span className="min-w-0 grow truncate">{done.text}</span>
              <button key={done.text} type="button" autoFocus={done.focus} className="min-h-11 shrink-0 rounded-full px-3 font-bold text-lime" onClick={() => { onChange(done.index, done.before); setDone(null); }}>되돌리기</button>
              <button type="button" aria-label="알림 닫기" className="size-11 shrink-0 text-xl" onClick={() => setDone(null)}>×</button>
            </div>
          )}
          <p className="mt-10 text-sm text-sub">운영시간 및 실시간 공지는 가게별로 수시로 변경될 수 있으니 보다 정확한 정보는 웹사이트나 SNS 계정을 통해 확인해주세요.</p>
          <p className="mt-1 text-sm text-sub">사진·시설 정보: 한국관광공사 열린관광 모두의 여행</p>
        </>
      )}
    </div>
  );
}

function noFoodText(day: PlanDay, needs: string[]) {
  if (!day.noFood) return "이날 코스에는 식당이 없어요.";
  return needs.length ? `근처에 고른 시설(${needs.join(", ")})이 모두 확인된 식당이 없어요.` : "근처에 식당이 없어요.";
}

function PlanTab({ plan, index, on, onClick }: { plan: Plan; index: number; on: boolean; onClick: () => void }) {
  const names = plan.days.flatMap((d) => d.places.map((p) => p.name)).join(", ");
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-w-0 rounded-2xl px-5 py-3.5 text-left ${on ? "bg-lime" : "bg-chip hover:bg-line"}`}>
      <strong className="block text-lg">코스 {index + 1}</strong>
      <span className={`block truncate text-sm ${on ? "text-ink" : "text-sub"}`}>{names}</span>
    </button>
  );
}

function ChoicePanel({ choice, options }: { choice: PlanChoice; options: Options }) {
  const distance = options.distances.find((d) => d.id === choice.distance)!;
  const needs = options.needs.filter((n) => choice.needs.includes(n.id)).map((n) => n.label);
  const rows = [
    ["이동", choice.transport],
    ["이동 거리", choice.transport === "휠체어·도보" ? `${options.walkKm}km 안` : distance.label],
    ["편의시설", needs.join(", ") || "고르지 않음"],
    ["술집", choice.bars ? "포함" : "빼기"],
    ["테마", choice.interests.join(", ")],
  ];
  return (
    <div className="mb-6 grid gap-6 rounded-2xl bg-surface p-5 md:grid-cols-2">
      <dl className="grid grid-cols-[5.5rem_1fr] gap-y-1.5">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-sub">{k}</dt><dd className="font-bold">{v}</dd></div>)}
      </dl>
      <div>
        <h2 className="mb-2 text-sub">아이콘 뜻</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {options.needs.map((n) => <li key={n.id} className="flex items-center gap-1.5"><NeedSvg id={n.id} className="size-6 text-green" />{n.label}</li>)}
        </ul>
        <p className="mt-3 text-sm text-sub">✓ 있음 · ! 조건 확인 필요 · ? 내가 고른 시설인데 미확인 · 흐린 그림은 정보 없음</p>
      </div>
    </div>
  );
}

function Tips({ list, name }: { list: NonNullable<Place["tips"]>; name: string }) {
  return (
    <ul className="space-y-1.5">
      {list.map((t, i) => (
        <li key={i} className="break-keep">{t.text}
          {t.url !== list[i + 1]?.url && <a href={t.url} target="_blank" rel="noreferrer" className="ml-1.5 text-xs text-sub underline underline-offset-2">출처<span className="sr-only"> {name} 꿀팁, 새 창</span></a>}
        </li>
      ))}
    </ul>
  );
}

type CardProps = { place: Place; order: number; color: string; choice: PlanChoice; needs: Need[]; next?: Place; km?: number; onRemove: () => void; onMove: { before: (() => void) | null; after: (() => void) | null } };

function PlaceCard({ place, order, color, choice, needs, next, km, onRemove, onMove }: CardProps) {
  const facts = needs.flatMap((n) => place.needs[n.id]!.facts.map((f) => ({ ...f, label: n.label })));
  const tips = place.tips ?? [];
  const link = "inline-flex min-h-11 items-center font-bold text-green underline underline-offset-4";
  const arrow = "flex size-10 items-center justify-center rounded-full bg-white text-lg font-bold hover:bg-chip";
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white">
      <div className="relative">
        <PlacePhoto name={place.name} src={place.photo} />
        <span className="absolute top-3 left-3 flex size-9 items-center justify-center rounded-full text-lg font-bold text-white" style={{ background: color }}>
          <span className="sr-only">방문 순서 </span>{order}
        </span>
        <div className="absolute top-2.5 right-2.5 flex gap-1.5">
          {onMove.before && <button id={`move-1-${place.id}`} type="button" title="순서 앞으로" aria-label={`${place.name} 순서 앞으로, 지금 ${order}번째`} onClick={onMove.before} className={arrow}>↑</button>}
          {onMove.after && <button id={`move1-${place.id}`} type="button" title="순서 뒤로" aria-label={`${place.name} 순서 뒤로, 지금 ${order}번째`} onClick={onMove.after} className={arrow}>↓</button>}
          <button type="button" onClick={onRemove} className="min-h-10 rounded-full bg-white px-4 text-sm font-bold hover:bg-chip">
            빼기<span className="sr-only"> {place.name}</span>
          </button>
        </div>
      </div>
      <div className="flex grow flex-col p-4">
        <h3 className="text-lg leading-snug font-bold">{place.name}</h3>
        <p className="mt-0.5 mb-4 truncate text-sm text-sub" title={place.address}>{place.address.replace(/^서울특별시 /, "")}</p>
        <NeedIcons list={needs} needs={place.needs} chosen={choice.needs} />
        {tips.length > 0 && (
          <div className="mt-4 rounded-xl bg-surface px-3.5 py-3 text-sm">
            <h4 className="mb-1 font-bold text-green">꿀팁</h4>
            <Tips list={tips.slice(0, 2)} name={place.name} />
          </div>
        )}
        <a className={`${link} mt-2 self-start text-sm`} href={place.mapUrl} target="_blank" rel="noreferrer">네이버 장소 정보<span className="sr-only"> {place.name}, 새 창</span></a>
        <details className="text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center text-sub">자세히 <span aria-hidden className="ml-1">▾</span><span className="sr-only"> {place.name}</span></summary>
          {tips.length > 2 && <div className="mb-3"><Tips list={tips.slice(2)} name={place.name} /></div>}
          <ul className="space-y-1">
            {facts.map((f, i) => <li key={i}><b>{f.label}</b> {f.text} <span className="text-sub">({f.checkedOn} 확인)</span></li>)}
          </ul>
          <p className="flex gap-5">
            {facts[0] && <a className={link} href={facts[0].url} target="_blank" rel="noreferrer">출처<span className="sr-only"> {place.name}, 새 창</span></a>}
          </p>
        </details>
      </div>
      {next && (
        <a href={naverRoute(place, next, choice.transport)} target="_blank" rel="noreferrer"
          className="flex min-h-12 items-center justify-between border-t border-line px-4 text-sm hover:bg-surface">
          <span className="text-sub">다음까지 직선 {formatKm(km!)}</span>
          <span className="shrink-0 font-bold text-green">길찾기<span className="sr-only"> {place.name}에서 {next.name}, 새 창</span></span>
        </a>
      )}
    </li>
  );
}
