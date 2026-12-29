"use client";

import { useEffect, useMemo, useState } from "react";
import lines from "../data/mascot-lines.json";
import photoCredit from "../data/photo-credit.json";
import names from "../data/plan-names.json";
import { addPlace, hasPlace, movePlace, removePlace } from "../lib/edit-plan";
import { naverRoute } from "../lib/naver";
import type { Place, Plan, PlanChoice, PlanDay } from "../lib/plan";
import { isEatery } from "../lib/plan";
import { namePlan } from "../lib/plan-name";
import type { Need } from "../lib/recommend";
import { planSpeech, type Listener } from "../lib/speech";
import { fill } from "../lib/talk";
import { AddPlace } from "./add-place";
import { guide, Listen } from "./comfort";
import { DAY_COLORS, formatDays, formatKm } from "./format";
import { BeerMug, NeedIcons, NeedSvg } from "./need-icon";
import { OnsudalSays } from "./onsudal";
import { photoNote, PlacePhoto } from "./place-photo";
import type { Answer, Options } from "./planner";
import { RouteMap } from "./route-map";
import { hush } from "./voice";

type Props = {
  choice: PlanChoice;
  options: Options;
  answer: Answer | null;
  active: number; // 보고 있는 코스
  setActive: (index: number) => void;
  error: string | null;
  onRetry: () => void;
  onApply: (choice: PlanChoice) => void;
  onChange: (index: number, plan: Plan) => void;
  onEdit: () => void;
};

// 부드럽게 옮겨 간다. "동작 줄이기"를 켰으면 바로 옮긴다.
const glideTo = (id: string, block: ScrollLogicalPosition) =>
  document.getElementById(id)?.scrollIntoView({ block, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
const isWide = () => matchMedia("(min-width: 64rem)").matches; // 지도가 카드 옆에 붙어 있는 PC 크기

const outline = "min-h-11 rounded-full border border-control bg-paper px-5 hover:bg-chip";

export function Result({ choice, options, answer, active, setActive, error, onRetry, onApply, onChange, onEdit }: Props) {
  const [day, setDay] = useState<number | null>(null); // null이면 전체
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<{ day: number; kind: string | null } | null>(null); // 장소를 추가할 날과 먼저 보여 줄 종류
  const [done, setDone] = useState<{ text: string; index: number; before: Plan; focus: boolean } | null>(null); // 방금 한 일. 되돌릴 수 있다
  const [picked, setPicked] = useState<number | null>(null); // 지도와 카드에서 함께 강조할 장소
  const plan = answer?.plans[active];
  const shown = useMemo(() => plan?.days.map((d, index) => ({ ...d, index })).filter((d) => day === null || d.index === day) ?? [], [plan, day]);

  const listener: Listener = { needs: options.needs, chosen: choice.needs, car: choice.transport === "자가용" };
  const message = answer && fill(answer.plans.length === 0 ? lines.none : answer.plans.length < 3 ? lines.few : lines.found, { count: answer.plans.length });

  useEffect(() => { if (message) guide(message); }, [message]);
  useEffect(() => hush, []); // 화면을 떠나면 읽던 것을 멈춘다

  // 장소가 바뀌면 코스 이름도 다시 짓는다. 다른 코스의 이름은 그대로 둔다.
  const rename = (next: Plan) => namePlan(next, answer!.plans.filter((_, i) => i !== active), names);

  function remove(from: number, place: Place) {
    setDone({ text: `${place.name} 뺐어요`, index: active, before: plan!, focus: true });
    onChange(active, rename(removePlace(plan!, from, place.id)));
  }

  function add(to: number, place: Place) {
    const next = addPlace(plan!, to, place);
    const order = next.days[to]!.places.findIndex((p) => p.id === place.id) + 1;
    setDone({ text: `${order}번째에 넣었어요`, index: active, before: plan!, focus: false });
    onChange(active, rename(next));
  }

  // 고른 대여·수유실이 확인되지 않은 식당이나 카페가 이 코스에 있으면 알려 준다.
  const missing = options.needs.filter((n) => choice.needs.includes(n.id) && options.sightOnlyNeeds.includes(n.id) &&
    plan?.days.some((d) => d.places.some((p) => isEatery(p) && p.needs[n.id]?.status !== "확인됨"))).map((n) => n.label);

  // PC에서는 지도가 옆에 그대로 보이므로 카드로 바로 옮겨 간다. 휴대폰에서는 지도를 계속 볼 수 있게 옮기지 않는다.
  function pickOnMap(id: number | null) {
    setPicked(id);
    if (id !== null && isWide()) glideTo(`place-${id}`, "center");
  }

  function showOnMap(id: number) {
    setPicked(id);
    if (!isWide()) glideTo("route-map", "center");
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
    <div className="mx-auto max-w-[1840px] px-5 pb-10 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <h1 data-title tabIndex={-1} className="text-2xl font-bold tracking-tight sm:text-3xl">{formatDays(choice.days)} 추천 코스</h1>
        <div className="flex flex-wrap gap-2">
          {plan && <Listen id="plan" label="코스 듣기" name="" text={() => planSpeech(plan.title, shown, listener)} className={outline} />}
          <button type="button" aria-expanded={open} aria-controls="my-choice" className={outline} onClick={() => setOpen(!open)}>선택한 조건 <span aria-hidden>{open ? "▴" : "▾"}</span></button>
          <button type="button" className={outline} onClick={onEdit}>다시 고르기</button>
        </div>
      </header>

      <div id="my-choice" hidden={!open}><ChoicePanel choice={choice} options={options} /></div>

      <div aria-live="polite">
        {!answer && !error && <div className="flex justify-center py-20"><OnsudalSays busy>{lines.loading}</OnsudalSays></div>}
        {/* 코스가 3개면 화면에는 제목만 두고, 화면을 읽어 주는 프로그램에만 알린다. */}
        {answer && answer.plans.length >= 3 && <p className="sr-only">{message}</p>}
        {error && (
          <div role="alert" className="rounded-2xl border border-line bg-paper/80 p-5">
            <p className="mb-4 text-lg font-bold">{error}</p>
            <button type="button" className={outline} onClick={onRetry}>다시 찾기</button>
          </div>
        )}
        {answer && answer.plans.length < 3 && (
          <div className="mb-5 rounded-2xl border border-pista bg-pista-soft p-5">
            <p className="mb-1 text-lg font-bold">{message}</p>
            {answer.hints.length > 0 ? (
              <>
                <p className="text-lg">이렇게 바꾸면 더 볼 수 있어요.</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {answer.hints.map((h) => (
                    <li key={h.text}>
                      <button type="button" className={`min-h-11 rounded-full border border-line bg-paper px-5 py-2 text-left hover:bg-chip`} onClick={() => { setActive(0); setDay(null); setDone(null); onApply(h.choice); }}>
                        {h.text} <span className="text-deep">코스 {h.count}개</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="text-lg">테마를 더 고르거나 편의시설을 줄여 보세요.</p>}
          </div>
        )}
      </div>

      {plan && (
        <>
          <div role="group" aria-label="코스 고르기" className="grid gap-3 md:grid-cols-3">
            {answer!.plans.map((p, i) => (
              <PlanTab key={i} plan={p} index={i} on={i === active} onClick={() => { hush(); setActive(i); setDay(null); setDone(null); setPicked(null); }} />
            ))}
          </div>

          {missing.length > 0 && <p className="mt-4 rounded-2xl bg-paper/65 px-5 py-3">고른 시설({missing.join(", ")})이 없거나 확인되지 않은 식당·카페도 있어요.</p>}

          {plan.days.length > 1 && (
            <div role="group" aria-label="날짜 고르기" className="mt-5 flex flex-wrap gap-2">
              {[null, ...plan.days.keys()].map((d) => (
                <button key={d ?? "all"} type="button" aria-pressed={day === d} onClick={() => setDay(d)}
                  className={`flex min-h-11 items-center gap-2 rounded-full px-4 ${day === d ? "fill-deep font-bold text-white" : "bg-paper/65 text-sub hover:bg-paper"}`}>
                  {d !== null && <i aria-hidden className="size-3 rounded-full border border-white" style={{ background: DAY_COLORS[d] }} />}
                  {d === null ? "전체" : `${d + 1}일차`}
                </button>
              ))}
            </div>
          )}

          <div className="mt-6 gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(270px,24vw,440px)]">
            <div className="mb-7 lg:order-2 lg:mb-0"><div id="route-map" className="lg:sticky lg:top-5"><RouteMap days={shown} clientId={options.mapClientId} needs={options.needs} picked={picked} onPick={pickOnMap} /></div></div>
            <div className="space-y-9">
              {shown.map((d) => (
                <section key={`${active}-${d.index}`} aria-label={`${d.index + 1}일차`}>
                  <h2 className="mb-3 flex flex-wrap items-center gap-2 text-xl font-bold">
                    <i aria-hidden className="size-3.5 rounded-full" style={{ background: DAY_COLORS[d.index] }} /><span className="whitespace-nowrap">{d.index + 1}일차</span>
                    <span className="text-base font-normal whitespace-nowrap text-sub">{d.zone}</span>
                    <button type="button" onClick={() => setAdding({ day: d.index, kind: null })} className="ml-auto min-h-11 whitespace-nowrap rounded-full fill-sky px-5 text-base hover:brightness-95">
                      + 장소 추가<span className="sr-only"> {d.index + 1}일차</span>
                    </button>
                  </h2>
                  {choice.interests.includes(options.mealInterest) && !d.places.some((p) => p.kind === "식당") && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-paper/65 py-3 pr-3 pl-5">
                      <p>{noFoodText(d, options.needs.filter((n) => choice.needs.includes(n.id) && !options.sightOnlyNeeds.includes(n.id)).map((n) => n.label))}</p>
                      <button type="button" className={outline} onClick={() => setAdding({ day: d.index, kind: "식당" })}>식당 찾기<span className="sr-only"> {d.index + 1}일차</span></button>
                    </div>
                  )}
                  {d.places.length === 0 && <p className="rounded-2xl bg-chip py-12 text-center text-sub">장소가 없어요</p>}
                  <ol className="grid grid-cols-1 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-[14px]">
                    {d.places.map((p, i) => (
                      <PlaceCard key={p.id} place={p} order={i + 1} color={DAY_COLORS[d.index]!} choice={choice} needs={options.needs} next={d.places[i + 1]} km={d.km[i]} picked={p.id === picked} onPick={() => setPicked(p.id)} onShowMap={() => showOnMap(p.id)} onRemove={() => remove(d.index, p)}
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
            <div role="status" className="fixed inset-x-4 bottom-5 z-10 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-toast py-2 pr-2 pl-5 text-white">
              <span className="min-w-0 grow truncate">{done.text}</span>
              <button key={done.text} type="button" autoFocus={done.focus} className="min-h-11 shrink-0 rounded-full px-3 font-bold text-pista" onClick={() => { onChange(done.index, done.before); setDone(null); }}>되돌리기</button>
              <button type="button" aria-label="알림 닫기" className="size-11 shrink-0 text-xl" onClick={() => setDone(null)}>×</button>
            </div>
          )}
          <p className="mt-10 text-sm text-sub">운영시간 및 실시간 공지는 가게별로 수시로 변경될 수 있으니 보다 정확한 정보는 웹사이트나 SNS 계정을 통해 확인해주세요.</p>
          <p className="mt-1 text-sm text-sub">시설 정보: 한국관광공사 열린관광 모두의 여행, 무장애 여행 정보{checkedText(plan)}</p>
          <p className="mt-1 text-sm text-sub">사진 {photoCredit.credit} · <a href={photoCredit.policyUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">사진 저작권 정책<span className="sr-only">, 새 창</span></a></p>
          <p className="mt-1 text-sm text-sub">학생 과제로 만든 웹이에요. 방문하기 전에 시설과 운영 여부를 꼭 확인해 주세요.</p>
        </>
      )}
    </div>
  );
}

// 시설을 확인한 때. 장소마다 적지 않고 맨 아래에 한 번만, 가장 오래된 달로 적는다.
function checkedText(plan: Plan): string {
  const first = plan.days.flatMap((d) => d.places.flatMap((p) => Object.values(p.needs).flatMap((n) => n.facts.map((f) => f.checkedOn)))).sort()[0];
  return first ? ` (${first.slice(0, 4)}년 ${Number(first.slice(5, 7))}월 확인)` : "";
}

function noFoodText(day: PlanDay, needs: string[]) {
  if (!day.noFood) return "이날 코스에는 식당이 없어요.";
  return needs.length ? `근처에 고른 시설(${needs.join(", ")})이 모두 확인된 식당이 없어요.` : "근처에 식당이 없어요.";
}

function PlanTab({ plan, index, on, onClick }: { plan: Plan; index: number; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-w-0 rounded-2xl border-2 px-5 py-3 text-left ${on ? "border-deep fill-blend" : "border-transparent bg-paper/65 hover:bg-paper"}`}>
      <span className="block text-sm text-sub">코스 {index + 1}</span>
      <span className={`block text-lg leading-snug ${on ? "font-bold" : ""}`}>{plan.title} 코스</span>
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
    <div className="mb-6 grid gap-6 rounded-2xl bg-paper/65 p-5 md:grid-cols-2">
      <dl className="grid grid-cols-[5.5rem_1fr] gap-y-1.5">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-sub">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <div>
        <h2 className="mb-2 text-sub">아이콘 뜻</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {options.needs.map((n) => <li key={n.id} className="flex items-center gap-1.5"><NeedSvg id={n.id} className="size-6 text-deep" />{n.label}</li>)}
        </ul>
      </div>
    </div>
  );
}

// ○는 파랑, ✕는 갈색으로 보인다. 화면을 읽어 주는 프로그램에는 "있음", "없음"으로 들린다.
function Marked({ text }: { text: string }) {
  return text.split(/([○✕])/).map((part, i) => part === "○" || part === "✕"
    ? <b key={i} className={`font-black [-webkit-text-stroke:1.5px_currentColor] ${part === "○" ? "text-deep" : "text-warn"}`}><span aria-hidden>{part}</span><span className="sr-only">{part === "○" ? "있음" : "없음"}</span></b> : part);
}

function Tips({ list, name }: { list: NonNullable<Place["tips"]>; name: string }) {
  return (
    <ul className="space-y-1.5">
      {list.map((t, i) => (
        <li key={i} className="break-keep"><Marked text={t.text} />
          {t.url !== list[i + 1]?.url && <a href={t.url} target="_blank" rel="noreferrer" className="ml-1.5 text-xs text-sub underline underline-offset-2">출처<span className="sr-only"> {name} 꿀팁, 새 창</span></a>}
        </li>
      ))}
    </ul>
  );
}

// 술집 이름 끝에 붙는 맥주 그림. 마지막 글자와 묶어서 그림만 다음 줄로 떨어지지 않게 한다.
function BarMark({ last }: { last: string }) {
  return (
    <span className="whitespace-nowrap">{last}
      <span title="술집" className="ml-1.5 inline-block align-[-0.25em]"><BeerMug className="size-[25px]" /><span className="sr-only">술집</span></span>
    </span>
  );
}

type CardProps = { place: Place; order: number; color: string; choice: PlanChoice; needs: Need[]; next?: Place; km?: number; picked: boolean; onPick: () => void; onShowMap: () => void; onRemove: () => void; onMove: { before: (() => void) | null; after: (() => void) | null } };

function PlaceCard({ place, order, color, choice, needs, next, km, picked, onPick, onShowMap, onRemove, onMove }: CardProps) {
  const known = needs.filter((n) => place.needs[n.id]!.status !== "미확인");
  const source = known.flatMap((n) => place.needs[n.id]!.facts)[0]?.url;
  const tips = place.tips ?? [];
  // 설명이 있는 시설만 적는다. 있고 없고는 시설 그림이 알려 준다.
  const details = known.flatMap((n) => place.needs[n.id]!.short ?? []);
  const link = "inline-flex min-h-11 items-center text-deep underline underline-offset-4";
  const arrow = "flex size-[38px] items-center justify-center rounded-full bg-paper text-[18px] font-bold hover:bg-chip";
  return (
    // 한 번 떠오른 카드는 순서를 옮길 때 다시 떠오르지 않게 한다.
    <li id={`place-${place.id}`} className="rise flex scroll-mt-4 flex-col" style={{ animationDelay: `${0.1 + Math.min(order - 1, 5) * 0.09}s` }}
      onAnimationEnd={(e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove("rise"); }}>
    {/* 카드의 빈 곳을 눌러도 지도에서 강조한다. 키보드로는 번호 버튼을 쓴다. */}
    <div className="flex grow flex-col overflow-hidden rounded-2xl border border-line bg-paper/80 transition-shadow motion-reduce:transition-none"
      style={picked ? { borderColor: color, boxShadow: `0 0 0 3px ${color}` } : undefined}
      onClick={(e) => { if (!(e.target as Element).closest("a, button, summary")) onPick(); }}>
      <div className="relative">
        <PlacePhoto place={place} />
        <button id={`pick-${place.id}`} type="button" title="지도에서 보기" aria-label={`${place.name} 지도에서 보기, 방문 순서 ${order}번째`} aria-pressed={picked} onClick={onShowMap}
          className="absolute top-[9px] left-[9px] flex size-[40px] items-center justify-center rounded-full text-[19px] font-bold text-white" style={{ background: color }}>
          {order}
        </button>
        <div className="absolute top-[9px] right-[9px] flex gap-[4px]">
          {onMove.before && <button id={`move-1-${place.id}`} type="button" title="순서 앞으로" aria-label={`${place.name} 순서 앞으로, 지금 ${order}번째`} onClick={onMove.before} className={arrow}>↑</button>}
          {onMove.after && <button id={`move1-${place.id}`} type="button" title="순서 뒤로" aria-label={`${place.name} 순서 뒤로, 지금 ${order}번째`} onClick={onMove.after} className={arrow}>↓</button>}
          <button type="button" onClick={onRemove} className="min-h-[38px] rounded-full bg-paper px-[11px] text-[15px] hover:bg-chip">
            빼기<span className="sr-only"> {place.name}</span>
          </button>
        </div>
      </div>
      <p className="px-4 pt-1.5 text-right text-xs text-sub">{photoNote(place)}</p>
      <div className="flex grow flex-col p-4 pt-2 lg:p-[16px] lg:pt-2">
        <h3 className="text-lg leading-snug font-bold">
          {place.bar === "술집" ? <>{place.name.slice(0, -1)}<BarMark last={place.name.slice(-1)} /></> : place.name}
        </h3>
        <p className="mt-0.5 mb-4 truncate text-sm text-sub" title={place.address}>{place.address.replace(/^서울특별시 /, "")}</p>
        <NeedIcons list={needs} needs={place.needs} chosen={choice.needs} />
        {choice.transport === "자가용" && (
          <p className="mt-4 text-sm break-keep">주차장 {place.parking ? <Marked text={place.parking.status === "있음" ? "○" : "✕"} /> : <span className="text-sub">미확인</span>}
            {place.parking && <a href={place.parking.url} target="_blank" rel="noreferrer" className="ml-1.5 text-xs text-sub underline underline-offset-2">출처<span className="sr-only"> {place.name} 주차장, 새 창</span></a>}
          </p>
        )}
        {tips.length > 0 && (
          <details className="group mt-4 rounded-xl bg-surface px-3.5 text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-deep">
              <span>꿀팁<span className="sr-only"> {place.name}</span></span>
              <span className="group-open:hidden">더보기 <span aria-hidden>▾</span></span>
              <span className="hidden group-open:inline">접기 <span aria-hidden>▴</span></span>
            </summary>
            <div className="pb-3"><Tips list={tips} name={place.name} /></div>
          </details>
        )}
        <p className="mt-2 flex flex-wrap gap-x-5 text-sm">
          <a className={link} href={place.mapUrl} target="_blank" rel="noreferrer">네이버 장소 정보<span className="sr-only"> {place.name}, 새 창</span></a>
          {source && <a className={link} href={source} target="_blank" rel="noreferrer">시설 출처<span className="sr-only"> {place.name}, 새 창</span></a>}
        </p>
        {details.length > 0 && <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm text-sub">자세히 <span aria-hidden className="ml-1">▾</span><span className="sr-only"> {place.name}</span></summary>
          <ul className="space-y-1.5 break-keep">
            {details.map((text) => <li key={text}><Marked text={text} /></li>)}
          </ul>
        </details>}
      </div>
      {next && <Leg from={place} to={next} km={km!} transport={choice.transport} className="hidden min-h-12 border-t border-line px-4 py-2 sm:flex" />}
    </div>
    {next && <Leg from={place} to={next} km={km!} transport={choice.transport} arrow className="flex min-h-16 px-4 sm:hidden" />}
    {!next && <div className="h-4 sm:hidden" />}
    </li>
  );
}

// 다음 장소까지의 거리. 휴대폰에서는 카드와 카드 사이에, PC에서는 카드 맨 아래에 보인다.
function Leg({ from, to, km, transport, arrow = false, className }: { from: Place; to: Place; km: number; transport: string; arrow?: boolean; className: string }) {
  return (
    <a href={naverRoute(from, to, transport)} target="_blank" rel="noreferrer" className={`items-center gap-3 text-sm hover:bg-surface ${className}`}>
      {arrow && <span aria-hidden className="text-lg font-bold text-deep">↓</span>}
      <span className="min-w-0 grow text-sub"><span className="text-ink">{to.name}</span>까지 직선 {formatKm(km)}</span>
      <span className="shrink-0 text-deep">길찾기<span className="sr-only">, 새 창</span></span>
    </a>
  );
}
