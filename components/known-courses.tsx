"use client";

import { useState } from "react";
import type { Need, Pick, Stop } from "../lib/recommend";
import { NeedPill } from "./need-pill";

type Props = { picks: Pick[]; needs: Need[]; allNeeds: Need[] };

export function KnownCourses({ picks, needs, allNeeds }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <section className="border-t border-line px-5 py-6">
      <h2 className="text-lg font-extrabold">이미 소개된 코스</h2>
      <p className="text-sub">당사자 글이나 기관이 소개한 코스예요. 고른 시설이 일부 장소에서만 확인됐을 수 있어요.</p>
      <ul className="mt-3 space-y-3">
        {picks.map(({ trip, reason }) => {
          const open = trip.id === openId;
          return (
            <li key={trip.id} className="rounded-2xl border-2 border-line">
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : trip.id)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-left hover:bg-surface">
                <span>
                  <span className="mr-2 rounded-full bg-green-soft px-3 py-0.5 text-sm font-bold text-green">{trip.firsthand ? "당사자 글" : "기관 소개"}</span>
                  <strong className="text-lg">{trip.title}</strong>
                  <span className="mt-1 block text-sm text-sub">{reason}</span>
                </span>
                <span className="shrink-0 font-bold text-green">{open ? "닫기" : "보기"}</span>
              </button>
              {open && (
                <div className="px-4 pb-4">
                  {trip.openUnknown && <p className="mb-2 rounded-xl bg-warn-soft p-3 font-bold text-warn">지금 문을 여는지 미확인이에요.</p>}
                  {trip.caution && <p className="mb-2 rounded-xl bg-warn-soft p-3 text-warn">{trip.caution}</p>}
                  {trip.days.map((d, i) => (
                    <div key={i}>
                      {trip.days.length > 1 && <h3 className="mt-3 font-extrabold">{i + 1}일차</h3>}
                      <ol>{d.stops.map((s, n) => <StopItem key={n} stop={s} order={n + 1} needs={needs} allNeeds={allNeeds} />)}</ol>
                    </div>
                  ))}
                  <p className="mt-3 text-sm text-sub">
                    <a href={trip.sourceUrl} target="_blank" rel="noreferrer" className="inline-block py-2 font-bold text-green underline underline-offset-4">코스 출처 보기<span className="sr-only"> 새 창</span> <span aria-hidden>↗</span></a>
                    {" "}({trip.checkedOn} 확인) · 순서: {trip.orderBasis}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function StopItem({ stop, order, needs, allNeeds }: { stop: Stop; order: number; needs: Need[]; allNeeds: Need[] }) {
  const shown = needs.length ? needs : allNeeds;
  const facts = shown.flatMap((n) => stop.needs[n.id]!.facts.map((f) => ({ ...f, label: n.label })));
  return (
    <li className="border-t border-line py-3">
      <p className="font-bold">{order}. {stop.name} <a href={stop.mapUrl} target="_blank" rel="noreferrer" className="ml-2 inline-block py-1 text-sm text-green underline underline-offset-4">지도에서 보기<span className="sr-only"> {stop.name}, 새 창</span> <span aria-hidden>↗</span></a></p>
      <ul className="mt-1 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((n) => <NeedPill key={n.id} label={n.label} status={stop.needs[n.id]!.status} chosen={needs.includes(n)} />)}
      </ul>
      {facts.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {facts.map((f, i) => (
            <li key={i}><b>{f.label}</b> · {f.text} <a href={f.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">출처</a> <span className="text-sub">({f.checkedOn} 확인)</span></li>
          ))}
        </ul>
      )}
    </li>
  );
}
