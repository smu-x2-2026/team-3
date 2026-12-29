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
  parking?: { status: "있음" | "없음"; url: string }; // 비어 있으면 미확인
  photo?: string;
  photoWhole?: boolean; // 자르면 안 되는 사진이라 전체를 보여 준다
  interests: string[];
  meal?: boolean;
  kind?: string; // 식당, 카페, 볼거리
  bar?: string; // "술집" 또는 "확인 필요"(data/bars.json)
  site?: string;
  type?: string; // 여행자에게 같은 경험인 장소끼리 묶는 종류(data/place-types.json). 모르면 비워 둔다
  minor?: boolean; // 동상이나 도매상가처럼 일부러 찾아가기엔 아쉬운 곳
  featured?: boolean; // 모아 둔 실제 여행 코스에 나온 곳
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
  sightOnlyNeeds?: string[]; // 볼거리에만 꼭 있어야 하는 시설. 식당과 카페는 없어도 추천한다
  stepNeed?: string; // 입구 턱이 없는지 보는 시설
  sameSpotKm?: number; // 이보다 가까운 볼거리 두 곳은 한 곳으로 본다
  tiringKm?: number; // 거리 제한이 없어도 한 번에 이보다 멀리 가면 힘들다고 본다
  nightInterest?: string; // 이 테마의 장소는 하루의 마지막에 둔다
  distances: { id: string; label: string; km: number | null }[];
  interests: { label: string }[];
};

const MAX = 3;
const WALK = "휠체어·도보";
const isFood = (p: Place) => p.kind === "식당";
export const isEatery = (p: Place) => p.kind === "식당" || p.kind === "카페";
const siteOf = (p: Place) => p.site ?? p.name;
const FOOD_DAY = 100; // 식당이 있는 날이 없는 날보다 항상 앞서게 한다.
const KM_COST = 1; // 1km 갈 때마다 이만큼 덜 좋아한다. 멀리 가도 된다고 골랐어도 가까운 곳이 있으면 가까운 곳을 고른다.
const FULL_DAY = 30; // 하루가 다 찬 날을 두 곳뿐인 날보다 앞세운다. 식당이 있는 날보다는 뒤다.
const HARD_IN = 3; // 대여나 수유실을 골랐을 때 입구 턱이 없다고 확인되지 않은 식당·카페는 이만큼 덜 좋아한다.
const HAS_ROOM = 3; // 고른 대여나 수유실이 있다고 확인된 식당·카페는 시설 하나마다 이만큼 더 좋아한다.
const NO_SIGHT = 50; // 볼거리 테마도 골랐는데 먹는 곳만 있는 날은 이만큼 덜 좋아한다.
const REPEAT = 6; // 같은 코스의 다른 날에 이미 간 종류는 이만큼 덜 좋아한다.

export type TypeRules = {
  foodStreetKm: number;
  foodStreet: string;
  minor: string;
  sights: { type: string; match: string }[];
  sightsByInterest: Record<string, string>;
  foods: { type: string; match: string }[];
};

export function markTypes(places: Place[], rules: TypeRules): Place[] {
  const sights = rules.sights.map((t) => ({ type: t.type, match: new RegExp(t.match) }));
  const foods = rules.foods.map((t) => ({ type: t.type, match: new RegExp(t.match) }));
  const minor = new RegExp(rules.minor);
  const typeOf = (p: Place) => p.kind === "카페" ? "카페"
    : (isFood(p) ? foods : sights).find((t) => t.match.test(p.name))?.type ??
      (isFood(p) ? undefined : p.interests.map((i) => rules.sightsByInterest[i]).find(Boolean));
  const streets = places.filter((p) => isFood(p) && new RegExp(rules.foodStreet).test(p.name));
  return places.map((p) => {
    // 먹자골목 안의 식당은 그 골목과 같은 종류로 본다.
    const street = isFood(p) ? streets.find((s) => distanceKm(s, p) <= rules.foodStreetKm) : undefined;
    return { ...p, type: typeOf(p) ?? (street && typeOf(street)), minor: !isFood(p) && minor.test(p.name) };
  });
}

// 하루에 함께 넣으면 한 곳을 두 번 간 것이나 다름없는 장소인지 본다.
const alike = (a: Place, b: Place, sameSpotKm = 0) => a === b || siteOf(a) === siteOf(b) || (a.type !== undefined && a.type === b.type) ||
  (a.type !== undefined && b.type !== undefined && a.kind === "볼거리" && b.kind === "볼거리" && ![a.type, b.type].includes("쇼핑몰") && distanceKm(a, b) <= sameSpotKm);

const orders = <T>(list: T[]): T[][] => list.length < 2 ? [list] : list.flatMap((x, i) => orders(list.toSpliced(i, 1)).map((rest) => [x, ...rest]));

// 고른 장소를 덜 돌아가는 순서로 놓는다. 야경은 마지막이 좋고, 식당으로 시작하지 않는 편이 좋다.
function bestOrder(day: Place[], limit: number, night?: string): Place[] {
  if (day.length < 2) return day;
  const isNight = (p: Place) => night !== undefined && p.interests.includes(night);
  const cost = (list: Place[]) => {
    const legs = list.slice(1).map((p, i) => distanceKm(list[i]!, p));
    if (legs.some((km) => km > limit)) return Infinity;
    return legs.reduce((a, b) => a + b, 0) + (day.some(isNight) && !isNight(list.at(-1)!) ? 3 : 0) + (isFood(list[0]!) ? 1 : 0);
  };
  return orders(day).reduce((a, b) => (cost(b) < cost(a) - 0.001 ? b : a), day);
}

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

// 고른 시설이 모두 확인되고, 고른 관심사에 하나라도 맞는 장소만 쓴다. 식당과 카페는 대여와 수유실이 없어도 쓴다.
// 술집을 넣지 않기로 했으면 술집인지 확인이 필요한 곳도 함께 뺀다.
function eligiblePlaces(places: Place[], choice: PlanChoice, rules: PlanRules): Place[] {
  const eateryNeeds = choice.needs.filter((n) => !rules.sightOnlyNeeds?.includes(n));
  return places.filter((p) => (choice.bars || !p.bar) && (isEatery(p) ? eateryNeeds : choice.needs).every((n) => p.needs[n]?.status === "확인됨") &&
    p.interests.some((i) => choice.interests.includes(i)));
}

// "맛집"을 골랐으면 하루 한 곳은 식당을 넣어 본다. 하루를 꽉 채우는 쪽을 먼저 짜 보고,
// 코스 3개가 안 되면 다른 방법으로도 짜서 코스가 가장 많은 것을 쓴다. 같으면 먼저 짠 것을 쓴다.
function tryAll(places: Place[], choice: PlanChoice, rules: PlanRules): Plan[] {
  let best: Plan[] = [];
  for (const food of choice.interests.includes(rules.mealInterest) ? [true, false] : [false]) {
    for (const full of [true, false]) {
      const plans = assemble(places, choice, rules, food, full);
      if (plans.length > best.length) best = plans;
      if (best.length === MAX) return best;
    }
  }
  return best;
}

// 테마를 더 골랐다고 코스가 줄면 안 된다. 코스가 모자라면 테마를 하나씩 빼고도 짜 보고, 더 많이 나오는 쪽을 쓴다.
function build(places: Place[], choice: PlanChoice, rules: PlanRules): Plan[] {
  let best = tryAll(places, choice, rules);
  if (choice.interests.length < 2) return best;
  for (const skip of choice.interests) {
    if (best.length === MAX) break;
    const plans = tryAll(places, { ...choice, interests: choice.interests.filter((i) => i !== skip) }, rules);
    if (plans.length > best.length) best = plans;
  }
  return best;
}

function assemble(places: Place[], choice: PlanChoice, rules: PlanRules, food: boolean, full: boolean): Plan[] {
  const limit = limitOf(choice, rules);
  const tired = (km: number) => (Number.isFinite(limit) ? 0 : Math.max(0, km - (rules.tiringKm ?? Infinity))); // 멀수록 빠르게 싫어진다
  const perDay = choice.days === 1
    ? Math.max(rules.placesPerDay, Math.min(choice.interests.length, 4)) : rules.placesPerDay;
  const left = new Set(eligiblePlaces(places, choice, rules).sort((a, b) => a.name.localeCompare(b.name, "ko")));
  const foods = choice.interests.includes(rules.mealInterest) ? [...left].filter(isFood) : null;
  const mixed = choice.interests.length > 1; // 다른 테마도 골랐으면 식당은 되도록 하루 한 곳
  const plans: Plan[] = [];
  // 휠체어나 유모차로 다니는 분이 많으니, 입구 턱이 없다고 확인된 식당·카페를 먼저 고른다.
  const careful = choice.needs.some((n) => rules.sightOnlyNeeds?.includes(n));
  const hardIn = (p: Place) => careful && isEatery(p) && p.needs[rules.stepNeed ?? ""]?.status !== "확인됨";
  const chosenRooms = choice.needs.filter((n) => rules.sightOnlyNeeds?.includes(n));
  const rooms = (p: Place) => (isEatery(p) ? chosenRooms.filter((n) => p.needs[n]?.status === "확인됨").length : 0);
  const eateries = [...left].filter(isEatery).flatMap((p) => p.interests);
  const wantsSight = choice.interests.some((i) => !eateries.includes(i)); // 먹는 곳으로는 채울 수 없는 테마를 골랐다

  // 관심사가 똑같은 장소끼리 묶고, 가까운 순서로 미리 적어 둔다. 그러면 묶음마다 가장 가까운 한 곳만 비교하면 된다.
  const groupOf = (p: Place) => `${p.type ?? ""}|${p.minor ? "작은 곳" : ""}|${p.featured ? "코스" : ""}|${p.meal ? "식사" : ""}|${isFood(p) ? "식당" : ""}|${hardIn(p) ? "턱 미확인" : ""}|${rooms(p)}|${p.interests.filter((i) => choice.interests.includes(i)).join("|")}`;
  const groups = [...Map.groupBy(left, groupOf).values()];
  const near = new Map([...left].map((a) => [a, groups.map((group) => group.flatMap((p) => {
    const km = p === a ? Infinity : distanceKm(a, p);
    return km <= limit && km !== Infinity ? [{ p, km }] : [];
  }).sort((x, y) => x.km - y.km))]));

  const liking = (p: Place, target: string) =>
    (p.interests.includes(target) ? 3 : 0) + p.interests.filter((i) => choice.interests.includes(i)).length +
    (p.featured ? 1 : 0) - (p.minor ? 3 : 0) - (hardIn(p) ? HARD_IN : 0) + rooms(p) * HAS_ROOM;

  // 첫 장소 후보마다 가까운 곳을 이어 보고, 점수가 가장 높은 하루를 고른다.
  function bestDay(turn: number, seen: Set<string | undefined>): Place[] {
    const repeat = (p: Place) => (p.type !== undefined && seen.has(p.type) ? REPEAT : 0);
    const target = (slot: number) => choice.interests[(turn + slot) % choice.interests.length]!;
    let best: Place[] = [];
    let bestScore = -Infinity;
    for (const seed of left) {
      const day = [seed];
      let score = liking(seed, target(0)) - repeat(seed);
      let tiring = false;
      let flipped = false;
      while (day.length < perDay) {
        const last = day.at(-1)!;
        let next: Place | null = null;
        let nextScore = -Infinity;
        const enoughMeals = day.filter((p) => p.meal).length >= rules.mealsPerDay;
        const fed = day.some(isFood);
        let nextFits = false;
        for (const group of near.get(last)!) {
          const found = group.find(({ p }) => left.has(p) && !(enoughMeals && p.meal) &&
            !day.some((d) => alike(d, p, rules.sameSpotKm)));
          if (!found) continue;
          const s = liking(found.p, target(day.length)) - found.km * KM_COST - tired(found.km) - repeat(found.p);
          // 식당이 아직 없으면 식당을, 이미 있으면 다른 곳을 먼저 고른다.
          const fits = food && (!fed || mixed) && isFood(found.p) !== fed;
          if (fits !== nextFits ? fits : s > nextScore) [next, nextScore, nextFits] = [found.p, s, fits];
        }
        if (!next && !flipped && day.length > 1) {
          day.reverse(); // 끝에서 더 갈 곳이 없으면 앞쪽에서 이어 본다
          flipped = true;
          continue;
        }
        if (!next || (day.length >= rules.minPlacesPerDay && nextScore < 0 && tired(distanceKm(last, next)) > 0)) break; // 너무 멀면 억지로 채우지 않는다
        tiring ||= tired(distanceKm(last, next)) > 0;
        day.push(next);
        score += nextScore;
      }
      if (food && day.some(isFood)) score += FOOD_DAY + (isFood(seed) ? 0 : 1); // 볼거리로 시작하는 날을 조금 더 좋아한다
      if (wantsSight && day.every(isEatery)) score -= NO_SIGHT;
      if (full && !tiring) score += FULL_DAY * day.length; // 멀리까지 가서 채운 날은 앞세우지 않는다
      if (day.length >= rules.minPlacesPerDay && score > bestScore) [best, bestScore] = [day, score];
    }
    return bestOrder(best, limit, rules.nightInterest);
  }

  const take = (day: Place[]) => {
    const visited = new Set(day.map(siteOf));
    for (const p of left) if (visited.has(siteOf(p))) left.delete(p);
  };

  // 코스를 다 짠 뒤 덜 찬 날에 남은 장소를 넣어 본다. 끝에만 잇지 않고 가운데에도 넣어 본다.
  function fill(day: Place[], seen: Set<string | undefined>): Place[] {
    while (day.length < perDay) {
      let best: Place[] | null = null;
      let bestScore = -Infinity;
      for (const p of left) {
        if ((p.meal && day.filter((d) => d.meal).length >= rules.mealsPerDay) || (food && mixed && isFood(p) && day.some(isFood)) ||
          day.some((d) => alike(d, p, rules.sameSpotKm))) continue;
        const next = bestOrder([...day, p], limit, rules.nightInterest);
        const legs = next.slice(1).map((d, i) => distanceKm(next[i]!, d));
        if (legs.some((km) => km > limit || tired(km) > 0)) continue;
        const score = liking(p, "") - legs.reduce((a, b) => a + b, 0) * KM_COST - (p.type !== undefined && seen.has(p.type) ? REPEAT : 0);
        if (score > bestScore) [best, bestScore] = [next, score];
      }
      if (!best) return day;
      take(best);
      day = best;
    }
    return day;
  }

  // 장소는 코스끼리도 겹치지 않는다. 날짜를 다 채우지 못하면 그 코스는 내놓지 않는다.
  const courses: Place[][][] = [];
  while (courses.length < MAX) {
    const before = [...left];
    const days: Place[][] = [];
    for (let d = 0; d < choice.days; d++) {
      const seen = new Set(days.flatMap((x) => x.map((p) => p.type)));
      const day = bestDay(d * perDay + courses.length, seen);
      if (!day.length) break;
      take(day);
      days.push(day);
    }
    if (days.length < choice.days) {
      for (const p of before) left.add(p); // 다 짜지 못한 코스의 장소는 돌려놓는다
      break;
    }
    courses.push(days);
  }
  for (const course of courses) {
    const days = course.map((places, d) => {
      const day = fill(places, new Set(course.flatMap((x, i) => (i === d ? [] : x.map((p) => p.type)))));
      course[d] = day;
      const noFood = foods !== null && !day.some(isFood) && !foods.some((f) => day.some((p) => distanceKm(p, f) <= limit));
      return noFood ? { ...makeDay(day), noFood } : makeDay(day);
    });
    const all = days.flatMap((d) => d.places);
    plans.push({
      title: "", // 이름은 lib/plan-name.ts에서 짓는다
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
  const eligible = eligiblePlaces(places, choice, rules).length;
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
