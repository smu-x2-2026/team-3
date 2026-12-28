// 조건에 맞는 장소를 골라 일차별 코스를 짜는 계산. 화면과 DB는 모른다.
import type { NeedInfo } from "./recommend.ts";

export type Place = {
  id: number;
  name: string;
  address: string;
  zone: string;
  lat: number;
  lng: number;
  mapUrl: string;
  interests: string[];
  needs: Record<string, NeedInfo>;
};
export type PlanChoice = { days: number; transport: string; needs: string[]; distance: string; interests: string[] };
export type PlanDay = { zone: string; places: Place[]; km: number[] };
export type Plan = { title: string; interests: string[]; days: PlanDay[] };
export type PlanResult = { plans: Plan[]; eligible: number; hints: string[] };
export type PlanRules = {
  placesPerDay: number;
  minPlacesPerDay: number;
  walkKm: number;
  distances: { id: string; level: string; km: number | null }[];
  interests: { label: string }[];
};

const MAX = 3;
const WALK = "휠체어·도보";
const FAR_SCALE = 10; // 거리 제한이 없을 때도 가까운 곳을 조금 더 좋아하게 한다.

export function distanceKm(a: Pick<Place, "lat" | "lng">, b: Pick<Place, "lat" | "lng">): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function limitOf(choice: PlanChoice, rules: PlanRules): number {
  const km = rules.distances.find((d) => d.id === choice.distance)?.km ?? Infinity;
  return choice.transport === WALK ? Math.min(km, rules.walkKm) : km;
}

// 고른 시설이 모두 확인되고, 고른 관심사에 하나라도 맞는 장소만 쓴다.
function eligiblePlaces(places: Place[], choice: PlanChoice): Place[] {
  return places.filter((p) => choice.needs.every((n) => p.needs[n]?.status === "확인됨") &&
    p.interests.some((i) => choice.interests.includes(i)));
}

function build(places: Place[], choice: PlanChoice, rules: PlanRules): Plan[] {
  const limit = limitOf(choice, rules);
  const scale = Number.isFinite(limit) ? limit : FAR_SCALE;
  const perDay = choice.days === 1
    ? Math.max(rules.placesPerDay, Math.min(choice.interests.length, 4)) : rules.placesPerDay;
  const left = new Set(eligiblePlaces(places, choice).sort((a, b) => a.name.localeCompare(b.name, "ko")));
  const plans: Plan[] = [];

  const liking = (p: Place, target: string) =>
    (p.interests.includes(target) ? 3 : 0) + p.interests.filter((i) => choice.interests.includes(i)).length;

  // 첫 장소 후보마다 가까운 곳을 이어 보고, 점수가 가장 높은 하루를 고른다.
  function bestDay(turn: number): Place[] {
    const target = (slot: number) => choice.interests[(turn + slot) % choice.interests.length]!;
    let best: Place[] = [];
    let bestScore = -Infinity;
    for (const seed of left) {
      const day = [seed];
      let score = liking(seed, target(0));
      while (day.length < perDay) {
        const last = day.at(-1)!;
        let next: Place | null = null;
        let nextScore = -Infinity;
        for (const p of left) {
          if (day.includes(p)) continue;
          const km = distanceKm(last, p);
          if (km > limit) continue;
          const s = liking(p, target(day.length)) - km / scale;
          if (s > nextScore) [next, nextScore] = [p, s];
        }
        if (!next) break;
        day.push(next);
        score += nextScore;
      }
      if (day.length >= rules.minPlacesPerDay && score > bestScore) [best, bestScore] = [day, score];
    }
    return best;
  }

  // 장소는 코스끼리도 겹치지 않는다. 날짜를 다 채우지 못하면 그 코스는 내놓지 않는다.
  while (plans.length < MAX) {
    const days: PlanDay[] = [];
    for (let d = 0; d < choice.days; d++) {
      const day = bestDay(d * perDay + plans.length);
      if (!day.length) return plans;
      for (const p of day) left.delete(p);
      days.push({ zone: mainZone(day), places: day, km: day.slice(1).map((p, i) => distanceKm(day[i]!, p)) });
    }
    const all = days.flatMap((d) => d.places);
    plans.push({
      title: `${mainZone(all)} (${all[0]!.name} 등)`,
      interests: choice.interests.filter((i) => all.some((p) => p.interests.includes(i))),
      days,
    });
  }
  return plans;
}

function mainZone(places: Place[]): string {
  const count = (zone: string) => places.filter((p) => p.zone === zone).length;
  return places.map((p) => p.zone).reduce((a, b) => (count(b) > count(a) ? b : a));
}

export function makePlans(places: Place[], choice: PlanChoice, rules: PlanRules, label: (id: string) => string): PlanResult {
  const plans = build(places, choice, rules);
  const eligible = eligiblePlaces(places, choice).length;
  if (plans.length === MAX) return { plans, eligible, hints: [] };

  // 조건을 하나씩만 바꿔 보고, 코스가 늘어나는 방법을 알려 준다.
  const tries: { text: string; choice: PlanChoice }[] = [
    ...choice.needs.map((n) => ({ text: `'${label(n)}' 빼기`, choice: { ...choice, needs: choice.needs.filter((x) => x !== n) } })),
    ...rules.interests.filter((i) => !choice.interests.includes(i.label))
      .map((i) => ({ text: `관심사에 '${i.label}' 더하기`, choice: { ...choice, interests: [...choice.interests, i.label] } })),
  ];
  const wider = rules.distances[rules.distances.findIndex((d) => d.id === choice.distance) + 1];
  if (wider && choice.transport !== WALK) tries.push({ text: `이동 거리를 '${wider.level}'(으)로 바꾸기`, choice: { ...choice, distance: wider.id } });
  if (choice.transport === WALK) tries.push({ text: "이동수단을 '대중교통'으로 바꾸기", choice: { ...choice, transport: "대중교통" } });
  if (choice.days > 1) tries.push({ text: `여행 일수를 ${choice.days - 1}일로 줄이기`, choice: { ...choice, days: choice.days - 1 } });
  const hints = tries.map((t) => ({ text: t.text, n: build(places, t.choice, rules).length }))
    .filter((t) => t.n > plans.length)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((t) => `${t.text}: 코스 ${t.n}개를 볼 수 있어요.`);
  return { plans, eligible, hints };
}
