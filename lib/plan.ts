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
  tips?: { text: string; url: string; checkedOn: string }[]; // 꿀팁. 앞에 있을수록 먼저 보여 준다
  parking?: { text: string; url: string }; // 주차할 곳이 있다고 적힌 장소만. 없으면 미확인
  photo?: string;
  interests: string[];
  meal?: boolean;
  kind?: string; // 식당, 카페, 볼거리
  bar?: string; // "술집" 또는 "확인 필요"(data/bars.json)
  site?: string;
  needs: Record<string, NeedInfo>;
};
export type PlanChoice = { bars: boolean; days: number; transport: string; needs: string[]; distance: string; interests: string[] };
// noFood: "맛집"을 골랐고, 갈 수 있는 거리에 조건에 맞는 식당이 하나도 없는 날
export type PlanDay = { zone: string; places: Place[]; km: number[]; noFood?: boolean };
export type Plan = { title: string; interests: string[]; days: PlanDay[] };
export type Hint = { text: string; count: number; choice: PlanChoice };
export type PlanResult = { plans: Plan[]; eligible: number; hints: Hint[] };
export type PlanRules = {
  placesPerDay: number;
  minPlacesPerDay: number;
  mealsPerDay: number;
  walkKm: number;
  mealInterest: string;
  distances: { id: string; label: string; km: number | null }[];
  interests: { label: string }[];
};

const MAX = 3;
const WALK = "휠체어·도보";
const isFood = (p: Place) => p.kind === "식당";
const siteOf = (p: Place) => p.site ?? p.name;
const FOOD_DAY = 100; // 식당이 있는 날이 없는 날보다 항상 앞서게 한다.
const FAR_SCALE = 10; // 거리 제한이 없을 때도 가까운 곳을 조금 더 좋아하게 한다.

// "덕수궁"과 "덕수궁 대한문"처럼 이름 앞부분이 같고 가까운 곳은 한 곳으로 본다.
export function markSites(places: Place[], siteKm: number, sites: string[] = []): Place[] {
  const roots = places.filter((p) => p.name.length >= 3).sort((a, b) => a.name.length - b.name.length);
  return places.map((p) => {
    const site = sites.find((s) => p.name.startsWith(s));
    if (site) return { ...p, site };
    const root = roots.find((r) => r.name.length < p.name.length && p.name.startsWith(r.name) &&
      /^[\s(\[·]|^[과와] /.test(p.name.slice(r.name.length)) && distanceKm(r, p) <= siteKm);
    return { ...p, site: root?.name ?? p.name };
  });
}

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
// 술집을 넣지 않기로 했으면 술집인지 확인이 필요한 곳도 함께 뺀다.
function eligiblePlaces(places: Place[], choice: PlanChoice): Place[] {
  return places.filter((p) => (choice.bars || !p.bar) && choice.needs.every((n) => p.needs[n]?.status === "확인됨") &&
    p.interests.some((i) => choice.interests.includes(i)));
}

// "맛집"을 골랐으면 하루 한 곳은 식당을 넣어 본다. 그것 때문에 코스가 줄면 예전처럼 짠다.
function build(places: Place[], choice: PlanChoice, rules: PlanRules): Plan[] {
  if (!choice.interests.includes(rules.mealInterest)) return assemble(places, choice, rules, false);
  const withFood = assemble(places, choice, rules, true);
  if (withFood.length === MAX) return withFood;
  const plain = assemble(places, choice, rules, false);
  return plain.length > withFood.length ? plain : withFood;
}

function assemble(places: Place[], choice: PlanChoice, rules: PlanRules, food: boolean): Plan[] {
  const limit = limitOf(choice, rules);
  const scale = Number.isFinite(limit) ? limit : FAR_SCALE;
  const perDay = choice.days === 1
    ? Math.max(rules.placesPerDay, Math.min(choice.interests.length, 4)) : rules.placesPerDay;
  const left = new Set(eligiblePlaces(places, choice).sort((a, b) => a.name.localeCompare(b.name, "ko")));
  const foods = choice.interests.includes(rules.mealInterest) ? [...left].filter(isFood) : null;
  const mixed = choice.interests.length > 1; // 다른 테마도 골랐으면 식당은 되도록 하루 한 곳
  const plans: Plan[] = [];

  // 관심사가 똑같은 장소끼리 묶고, 가까운 순서로 미리 적어 둔다. 그러면 묶음마다 가장 가까운 한 곳만 비교하면 된다.
  const groupOf = (p: Place) => `${p.meal ? "식사" : ""}|${isFood(p) ? "식당" : ""}|${p.interests.filter((i) => choice.interests.includes(i)).join("|")}`;
  const groups = [...Map.groupBy(left, groupOf).values()];
  const near = new Map([...left].map((a) => [a, groups.map((group) => group.flatMap((p) => {
    const km = p === a ? Infinity : distanceKm(a, p);
    return km <= limit && km !== Infinity ? [{ p, km }] : [];
  }).sort((x, y) => x.km - y.km))]));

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
        const full = day.filter((p) => p.meal).length >= rules.mealsPerDay;
        const fed = day.some(isFood);
        let nextFits = false;
        for (const group of near.get(last)!) {
          const found = group.find(({ p }) => left.has(p) && !(full && p.meal) &&
            !day.some((d) => d === p || siteOf(d) === siteOf(p)));
          if (!found) continue;
          const s = liking(found.p, target(day.length)) - found.km / scale;
          // 식당이 아직 없으면 식당을, 이미 있으면 다른 곳을 먼저 고른다.
          const fits = food && (!fed || mixed) && isFood(found.p) !== fed;
          if (fits !== nextFits ? fits : s > nextScore) [next, nextScore, nextFits] = [found.p, s, fits];
        }
        if (!next) break;
        day.push(next);
        score += nextScore;
      }
      if (food && day.some(isFood)) score += FOOD_DAY + (isFood(seed) ? 0 : 1); // 볼거리로 시작하는 날을 조금 더 좋아한다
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
      const visited = new Set(day.map(siteOf));
      for (const p of left) if (visited.has(siteOf(p))) left.delete(p);
      const noFood = foods !== null && !day.some(isFood) && !foods.some((f) => day.some((p) => distanceKm(p, f) <= limit));
      days.push(noFood ? { ...makeDay(day), noFood } : makeDay(day));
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

export const makeDay = (places: Place[], emptyZone = ""): PlanDay => ({
  zone: places.length ? mainZone(places) : emptyZone,
  places,
  km: places.slice(1).map((p, i) => distanceKm(places[i]!, p)),
});

function mainZone(places: Place[]): string {
  const count = (zone: string) => places.filter((p) => p.zone === zone).length;
  return places.map((p) => p.zone).reduce((a, b) => (count(b) > count(a) ? b : a));
}

export function makePlans(places: Place[], choice: PlanChoice, rules: PlanRules, label: (id: string) => string): PlanResult {
  const plans = build(places, choice, rules);
  const eligible = eligiblePlaces(places, choice).length;
  if (plans.length === MAX) return { plans, eligible, hints: [] };

  // 조건을 하나씩만 바꿔 보고, 코스가 늘어나는 방법을 알려 준다.
  // 테마, 이동, 일수 순서로 권한다. 꼭 필요할 수 있는 편의시설을 빼는 것은 다른 방법이 없을 때만 권한다.
  type Try = { text: string; part: Partial<PlanChoice> };
  const wider = rules.distances[rules.distances.findIndex((d) => d.id === choice.distance) + 1];
  const steps: Try[][] = [
    rules.interests.filter((i) => !choice.interests.includes(i.label))
      .map((i) => ({ text: `테마에 '${i.label}' 더하기`, part: { interests: [...choice.interests, i.label] } })),
    choice.transport === WALK ? [{ text: "이동을 '대중교통'으로 바꾸기", part: { transport: "대중교통" } }]
      : wider ? [{ text: `이동 거리를 '${wider.label}'로 바꾸기`, part: { distance: wider.id } }] : [],
    choice.days > 1 ? [{ text: `여행을 ${choice.days - 1}일로 줄이기`, part: { days: choice.days - 1 } }] : [],
  ];
  const better = (list: Try[]): Hint[] => list.map((t) => {
    const next = { ...choice, ...t.part };
    return { text: t.text, choice: next, count: build(places, next, rules).length };
  }).filter((t) => t.count > plans.length).sort((a, b) => b.count - a.count);
  const [themes, ...others] = steps.map(better);
  const rest = others.flat();
  let hints = [...themes!.slice(0, 3 - Math.min(rest.length, 2)), ...rest].slice(0, 3);
  if (!hints.length) {
    hints = better(choice.needs.map((n) => ({ text: `'${label(n)}' 빼기`, part: { needs: choice.needs.filter((x) => x !== n) } }))).slice(0, 3);
  }
  return { plans, eligible, hints };
}
