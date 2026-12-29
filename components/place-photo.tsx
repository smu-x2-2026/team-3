"use client";

import Image from "next/image";
import { useState } from "react";
import photoCredit from "../data/photo-credit.json";
import { isEatery, type Place } from "../lib/plan";
import { ART_NOTE, PlaceArt } from "./place-art";

// 사진 밑에 적는 말. 그림이면 그림이라고 알린다.
export const photoNote = (place: Place) => place.photo ? `사진 ${photoCredit.credit}` : ART_NOTE;

// 사진은 저장하지 않고 원래 사이트에서 바로 불러온다. whole은 자르면 안 되는 사진이다.
export function PlacePhoto({ place }: { place: Place }) {
  const { name, photo: src, photoWhole: whole } = place;
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative aspect-[4/3] bg-chip">
      {src && !failed
        ? <Image src={src} alt={`${name} 사진`} fill unoptimized loading="eager" referrerPolicy="no-referrer" className={whole ? "object-contain" : "object-cover"} onError={() => setFailed(true)} />
        : !src && isEatery(place) ? <PlaceArt name={name} cafe={place.kind === "카페"} />
        : <p className="flex h-full items-center justify-center text-sub">사진 없음</p>}
    </div>
  );
}
