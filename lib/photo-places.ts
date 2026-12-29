// 사진을 써도 된다고 표시된 장소는 그 사진으로 바꾸고, 새로 찾은 장소를 더한다.
// 쓸 수 있는 사진이 없는 식당과 카페는 사진 없이 남긴다(화면에는 그림이 나온다). 사진이 없는 볼거리는 뺀다.
import { isEatery, type Place } from "./plan.ts";
import type { NeedInfo } from "./recommend.ts";

type Photo = { contentId: string; url: string; license: string };
export type PhotoPlaces = {
  sourceUrl: string;
  kept: (Photo & { name: string })[];
  added: (Photo & Pick<Place, "name" | "address" | "zone" | "lat" | "lng" | "kind" | "interests"> & { parking?: string; needs: Record<string, NeedInfo> })[];
};

// 제1유형만 잘라도 된다. 나머지는 사진 전체를 보여 준다.
const photoOf = (p: Photo) => ({ photo: p.url, photoWhole: p.license !== "제1유형" });

export function usablePlaces(places: Place[], data: PhotoPlaces): Place[] {
  const kept = new Map(data.kept.map((p) => [p.name, p]));
  return [
    ...places.flatMap((p): Place[] => {
      const found = kept.get(p.name);
      if (found) return [{ ...p, ...photoOf(found) }];
      return isEatery(p) ? [{ ...p, photo: undefined }] : [];
    }),
    ...data.added.map((p): Place => ({
      id: Number(p.contentId), // DB 번호보다 훨씬 커서 겹치지 않는다
      name: p.name, address: p.address, zone: p.zone, lat: p.lat, lng: p.lng, kind: p.kind, interests: p.interests, needs: p.needs,
      mapUrl: `https://map.naver.com/p/search/${encodeURIComponent(p.name)}`,
      parking: p.parking === "있음" ? { status: "있음", url: data.sourceUrl } : undefined,
      ...photoOf(p),
    })),
  ];
}
