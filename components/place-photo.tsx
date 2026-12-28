"use client";

import Image from "next/image";
import { useState } from "react";

// 사진은 저장하지 않고 원래 사이트에서 바로 불러온다. 출처는 결과 화면 아래에 적는다.
export function PlacePhoto({ name, src }: { name: string; src?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative aspect-[4/3] bg-chip">
      {src && !failed
        ? <Image src={src} alt={`${name} 사진`} fill unoptimized loading="eager" referrerPolicy="no-referrer" className="object-cover" onError={() => setFailed(true)} />
        : <p className="flex h-full items-center justify-center text-sub">사진 없음</p>}
    </div>
  );
}
