"use client";

import { useEffect, useRef, useState } from "react";
import { nearest } from "../lib/edit-plan";
import type { Place } from "../lib/plan";
import type { Need } from "../lib/recommend";
import { formatKm } from "./format";
import { NeedIcons } from "./need-icon";
import { photoNote, PlacePhoto } from "./place-photo";

type Props = {
  title: string;
  near: Place[]; // 그날 가는 곳들. 여기서 가까운 곳을 먼저 보여 준다
  kinds: string[];
  firstKind: string | null;
  bars: boolean;
  needs: Need[];
  chosen: string[];
  has: (id: number) => boolean;
  onAdd: (place: Place) => void;
  onClose: () => void;
};

export function AddPlace({ title, near, kinds, firstKind, bars, needs, chosen, has, onAdd, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState(firstKind);
  const [found, setFound] = useState<{ wanted: string; places: Place[] | null }>({ wanted: "", places: [] });
  const word = query.trim();
  const params = new URLSearchParams({ q: word, bars: bars ? "1" : "0", ...(kind ? { kind } : {}) });
  for (const p of near) params.append("near", `${p.lat},${p.lng}`);
  const wanted = word || kind ? params.toString() : "";

  useEffect(() => {
    dialog.current?.showModal();
    if (!firstKind) input.current?.focus();
  }, [firstKind]);

  // 글자를 치다가 잠깐 멈추면 찾는다.
  useEffect(() => {
    if (!wanted) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/places?${wanted}`, { signal: stop.signal });
        setFound({ wanted, places: response.ok ? await response.json() : null });
      } catch {
        if (!stop.signal.aborted) setFound({ wanted, places: null });
      }
    }, 250);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [wanted]);

  const ready = wanted !== "" && found.wanted === wanted;
  const message = !wanted ? "종류를 고르거나 장소 이름을 입력하세요" : !ready ? "찾고 있어요…"
    : found.places === null ? "장소를 불러오지 못했어요. 다시 입력해 주세요." : found.places.length ? null : "찾는 장소가 없어요";

  return (
    <dialog ref={dialog} aria-labelledby="add-title" onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}
      className="m-auto h-[min(700px,90dvh)] w-[min(640px,calc(100vw-2rem))] max-w-none overflow-hidden rounded-3xl bg-paper p-0 text-ink backdrop:bg-black/50">
      <div className="flex h-full flex-col">
        <div className="px-5 pt-4 pb-4">
          <div className="flex items-center justify-between">
            <h2 id="add-title" className="text-xl font-bold">{title}</h2>
            <button type="button" aria-label="닫기" onClick={() => dialog.current?.close()} className="-mr-2 flex size-11 items-center justify-center rounded-full text-2xl hover:bg-chip">×</button>
          </div>
          <input ref={input} type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="장소 검색" placeholder="예: 경복궁, 카페, 성수동" maxLength={50}
            className="mt-2 min-h-13 w-full rounded-full bg-chip px-5 placeholder:text-sub" />
          <div role="group" aria-label="종류" className="mt-3 flex gap-2">
            {kinds.map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}
                className={`min-h-11 rounded-full px-5 ${kind === k ? "bg-brand text-white" : "bg-chip text-sub hover:bg-line"}`}>{k}</button>
            ))}
          </div>
        </div>
        <div className="relative min-h-0 grow overflow-y-auto border-t border-line px-5" tabIndex={-1}>
          <p aria-live="polite" className={message ? "py-14 text-center text-sub" : "sr-only"}>{message ?? `${found.places!.length}곳을 찾았어요`}</p>
          {ready && (
            <ul>
              {found.places?.map((p) => {
                const added = has(p.id);
                const close = nearest(near, p);
                return (
                  <li key={p.id} className="flex items-center gap-4 border-b border-line py-4 last:border-0">
                    <div className="hidden w-28 shrink-0 overflow-hidden rounded-xl min-[480px]:block"><PlacePhoto place={p} /></div>
                    <div className="min-w-0 grow">
                      <h3 className="font-bold">{p.name}</h3>
                      <p className="truncate text-sm text-sub">{p.address.replace(/^서울특별시 /, "")}</p>
                      <p className="mb-2.5 text-sm text-sub">{close && !added && `${close.from.name}에서 직선 ${formatKm(close.km)}`}</p>
                      <div><NeedIcons list={needs} needs={p.needs} chosen={chosen} /></div>
                    </div>
                    <button type="button" disabled={added} onClick={() => { onAdd(p); dialog.current?.close(); }}
                      className="min-h-11 shrink-0 rounded-full fill-sky px-5 hover:brightness-95 disabled:bg-chip disabled:text-sub">
                      {added ? "추가됨" : "추가"}<span className="sr-only"> {p.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {ready && [...new Set(found.places?.map(photoNote))].map((note) => <p key={note} className="py-2 text-xs text-sub">{note}</p>)}
        </div>
      </div>
    </dialog>
  );
}
