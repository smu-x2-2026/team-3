import type { ReactNode } from "react";
import type { Need, Status } from "../lib/recommend";

const ICONS: Record<string, ReactNode> = {
  lift: <><rect x="2.5" y="2.5" width="19" height="19" rx="2" /><circle cx="8.3" cy="8.2" r="1.5" /><circle cx="15.7" cy="8.2" r="1.5" /><path d="M6 17.5v-3a2.3 2.3 0 0 1 4.6 0v3" /><path d="M13.4 17.5v-3a2.3 2.3 0 0 1 4.6 0v3" /></>,
  toilet: <><path d="M7 12h13a1 1 0 0 1 1 1 5 5 0 0 1-5 5h-.6a.5.5 0 0 0-.4.77l1.5 2.47a.5.5 0 0 1-.4.76H5.4a.5.5 0 0 1-.4-.76L7 18" /><path d="M8 18a5 5 0 0 1-5-5V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v8" /></>,
  step: <><path d="M3 20h18" /><path d="M10 16V4h9v16" /><path d="M2 14h9" /><path d="m8 11 3 3-3 3" /></>,
  wheelchairRental: <><circle cx="16" cy="4" r="1.5" /><path d="m18 19 1-7-6 1" /><path d="m5 8 3-3 5.5 3-2.4 3.5" /><path d="M4.2 14.5a5 5 0 0 0 6.9 6" /><path d="M13.8 17.5a5 5 0 0 0-6.9-6" /></>,
  nursing: <><path d="M9 2h6v3H9z" /><path d="M9 5c0 2-2 3-2 5v10a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V10c0-2-2-3-2-5" /><path d="M7 13h4" /><path d="M7 17h4" /></>,
  strollerRental: <><path d="M3 5h2l3 10h9a4 4 0 0 0 4-4H7" /><path d="M13 11V3a8 8 0 0 1 8 8" /><circle cx="9" cy="19" r="2" /><circle cx="17" cy="19" r="2" /></>,
};

export function NeedSvg({ id, className = "size-5" }: { id: string; className?: string }) {
  return (
    <svg aria-hidden className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICONS[id]}</svg>
  );
}

// 술집 표시. 글자와 헷갈리지 않게 선 그림이 아니라 색을 채운 그림으로 보여 준다.
export function BeerMug({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} viewBox="0 0 24 24" fill="none" stroke="var(--color-beer-line)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 11h1.5a2.5 2.5 0 0 1 2.5 2.5v2a2.5 2.5 0 0 1-2.5 2.5H17" strokeWidth="1.6" />
      <path d="M4.5 8v12a2 2 0 0 0 2 2H15a2 2 0 0 0 2-2V8Z" fill="var(--color-beer)" />
      <path d="M8.5 13.5v5M13 13.5v5" stroke="#fff" strokeWidth="1.6" />
      <path d="M5 10a3.2 3.2 0 0 1 .2-6.3 4 4 0 0 1 6.2-1A3.4 3.4 0 0 1 17 5a2.6 2.6 0 0 1 0 5Z" fill="#fff" />
    </svg>
  );
}

// 진한 파랑은 "내가 고른 시설이 확인됨"일 때만 쓴다. 고른 시설이 확인되지 않았으면 점선과 ?로 나타내고 아래에 글로도 적는다.
export function NeedIcons({ list, needs, chosen }: { list: Need[]; needs: Record<string, { status: Status }>; chosen: string[] }) {
  const unsure = list.filter((n) => chosen.includes(n.id) && needs[n.id]!.status !== "확인됨");
  return (
    <>
      <ul className="grid max-w-76 grid-cols-6 gap-1.5">
        {list.map(({ id, label }) => {
          const status = needs[id]!.status;
          const mine = chosen.includes(id);
          const look = mine ? (status === "확인됨" ? "bg-deep text-white" : "border-2 border-dashed border-warn bg-white text-warn")
            : status === "미확인" ? "bg-chip text-faint" : "bg-chip text-ink";
          const badge = status === "확인됨" ? "✓" : status === "주의" ? "!" : mine ? "?" : null;
          return (
            <li key={id} title={`${label}: ${status}`} className={`relative flex aspect-square items-center justify-center rounded-xl ${look}`}>
              <NeedSvg id={id} className="size-[68%]" />
              {badge && (
                <span aria-hidden className={`absolute -top-1.5 -right-1 flex size-4 items-center justify-center rounded-full border border-white text-[0.7rem] leading-none font-bold ${badge === "✓" ? "bg-pista text-ink" : "bg-warn text-white"}`}>
                  {badge}
                </span>
              )}
              <span className="sr-only">{label}: {status}{mine && ", 내가 고른 시설"}</span>
            </li>
          );
        })}
      </ul>
      {unsure.length > 0 && (
        <p className="mt-2 text-sm font-bold text-warn">{unsure.map((n) => `${n.label}: ${needs[n.id]!.status === "주의" ? "조건 확인 필요" : "미확인"}`).join(", ")}</p>
      )}
    </>
  );
}
