// 추천받은 코스에서 장소를 빼거나 더하고, 더할 장소를 찾는다.
import { distanceKm, makeDay, type Place, type Plan } from "./plan.ts";

const change = (plan: Plan, day: number, edit: (places: Place[]) => Place[]): Plan => ({
  ...plan,
  days: plan.days.map((d, i) => (i === day ? makeDay(edit(d.places), d.zone) : d)),
});

export const removePlace = (plan: Plan, day: number, id: number): Plan =>
  change(plan, day, (places) => places.filter((p) => p.id !== id));

export const hasPlace = (plan: Plan, id: number): boolean => plan.days.some((d) => d.places.some((p) => p.id === id));

// 이동이 가장 적게 늘어나는 자리에 넣는다. 같으면 뒤쪽에 넣는다.
export function addPlace(plan: Plan, day: number, place: Place): Plan {
  if (hasPlace(plan, place.id)) return plan;
  return change(plan, day, (places) => {
    const extra = (at: number) => {
      const [before, after] = [places[at - 1], places[at]];
      return (before ? distanceKm(before, place) : 0) + (after ? distanceKm(place, after) : 0) - (before && after ? distanceKm(before, after) : 0);
    };
    let best = places.length;
    for (let at = places.length - 1; at >= 0; at--) if (extra(at) < extra(best) - 0.001) best = at;
    return places.toSpliced(best, 0, place);
  });
}

// 순서를 한 칸 앞(-1)이나 뒤(1)로 옮긴다.
export const movePlace = (plan: Plan, day: number, id: number, step: -1 | 1): Plan =>
  change(plan, day, (places) => {
    const from = places.findIndex((p) => p.id === id);
    const to = from + step;
    return from < 0 || to < 0 || to >= places.length ? places : places.with(from, places[to]!).with(to, places[from]!);
  });

export type Point = { lat: number; lng: number };
export type Kind = { label: string; words: string[] };
export type Search = { query: string; kind?: string; near: Point[]; bars: boolean };

// 여러 곳 중 가장 가까운 곳과 그 거리
export const nearest = <T extends Point>(points: T[], to: Point): { from: T; km: number } | null =>
  points.map((from) => ({ from, km: distanceKm(from, to) })).reduce<{ from: T; km: number } | null>((a, b) => (a && a.km <= b.km ? a : b), null);

const plain = (text: string) => text.toLowerCase().replace(/\s/g, "");

// 이름이 검색어로 시작하는 곳, 이름에 들어 있는 곳, 주소에 들어 있는 곳 순서로 찾고, 같으면 가까운 곳이 먼저다.
// "점심"처럼 종류를 뜻하는 말이면 그 종류도 찾고, 종류만 고르면 가까운 순서로 보여 준다.
// 이름을 쳐서 찾은 것이 아니면, 술집을 빼기로 한 사람에게 술집을 보여 주지 않는다.
export function searchPlaces(places: Place[], { query, kind, near, bars }: Search, kinds: Kind[], max = 20): Place[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length && !kind) return [];
  const meant = kinds.find((k) => k.words.includes(plain(query)))?.label;
  const rank = (p: Place) => {
    if (kind && p.kind !== kind) return 4;
    const allowed = bars || !p.bar;
    if (!words.length) return allowed ? 0 : 4;
    const name = plain(p.name);
    if (name.startsWith(plain(query))) return 0;
    if (name.includes(plain(query))) return 1;
    if (words.every((w) => name.includes(w) || plain(p.address).includes(w))) return 2;
    return meant && p.kind === meant && allowed ? 3 : 4;
  };
  return places.map((p) => ({ p, rank: rank(p), km: nearest(near, p)?.km ?? 0 }))
    .filter((x) => x.rank < 4)
    // 종류를 뜻하는 말이면 이름에 그 말이 있는지보다 가까운지가 중요하다.
    .sort((a, b) => (meant ? 0 : a.rank - b.rank) || a.km - b.km || a.p.name.localeCompare(b.p.name, "ko"))
    .slice(0, max)
    .map((x) => x.p);
}
