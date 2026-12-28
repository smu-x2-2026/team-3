import assert from "node:assert/strict";
import { test } from "node:test";
import { distanceKm, makePlans, markSites, type Place, type PlanChoice } from "./plan.ts";
import type { Status } from "./recommend.ts";

const RULES = {
  placesPerDay: 3, minPlacesPerDay: 2, mealsPerDay: 2, walkKm: 1.5, mealInterest: "맛집",
  distances: [{ id: "near", label: "가까이", km: 2 }, { id: "far", label: "멀리", km: null }],
  interests: [{ label: "역사" }, { label: "공원" }],
};
const CHOICE: PlanChoice = { bars: false, days: 1, transport: "대중교통", needs: ["a"], distance: "near", interests: ["역사"] };
let id = 0;
// 위도 0.009도가 약 1km다.
const place = (km: number, status: Status = "확인됨", interests = ["역사"]): Place => ({
  id: ++id, name: `곳${id}`, address: "", zone: "종로구", lat: 37.5 + km * 0.009, lng: 127, mapUrl: "", interests,
  needs: { a: { status, facts: [] } },
});
const run = (places: Place[], part: Partial<PlanChoice> = {}) => makePlans(places, { ...CHOICE, ...part }, RULES, () => "가");
const all = (r: ReturnType<typeof run>) => r.plans.flatMap((p) => p.days.flatMap((d) => d.places));

test("코스 3개를 짜고, 장소는 코스끼리도 겹치지 않는다", () => {
  const r = run(Array.from({ length: 20 }, (_, i) => place(i * 0.3)), { days: 2 });
  assert.equal(r.plans.length, 3);
  assert.ok(r.plans.every((p) => p.days.length === 2 && p.days.every((d) => d.places.length === 3 && d.km.length === 2)));
  assert.equal(new Set(all(r)).size, 18);
});

test("고른 시설이 확인되지 않았거나 주의인 장소, 관심사가 다른 장소는 쓰지 않는다", () => {
  const good = [place(0), place(0.1), place(0.2)];
  const r = run([...good, place(0.1, "미확인"), place(0.1, "주의"), place(0.1, "확인됨", ["공원"])]);
  assert.equal(r.eligible, 3);
  assert.deepEqual(new Set(all(r)), new Set(good));
});

test("고른 거리보다 먼 장소는 잇지 않고, 휠체어·도보는 더 가깝게 묶는다", () => {
  const places = Array.from({ length: 12 }, (_, i) => place(i * 1.8));
  const far = run(places);
  assert.ok(far.plans.length > 0 && far.plans.every((p) => p.days.every((d) => d.km.every((k) => k <= 2))));
  assert.equal(run(places, { transport: "휠체어·도보" }).plans.length, 0);
  assert.ok(Math.abs(distanceKm(place(0), place(1)) - 1) < 0.01);
});

test("장소가 모자라면 억지로 채우지 않고 바꿀 방법을 알려 준다", () => {
  const places = [place(0), place(0.1), place(0.2), ...Array.from({ length: 8 }, () => place(0.3, "미확인"))];
  const r = run(places);
  assert.equal(r.plans.length, 1);
  assert.deepEqual(r.hints, [{ text: "'가' 빼기", count: 3, choice: { ...CHOICE, needs: [] } }]);
  assert.deepEqual(run([]), { plans: [], eligible: 0, hints: [] });
});

test("술집을 넣지 않으면 술집과 확인이 필요한 곳을 빼고, 넣으면 그대로 둔다", () => {
  const places = [place(0), place(0.1), { ...place(0.1), bar: "술집" }, { ...place(0.1), bar: "확인 필요" }];
  assert.equal(run(places, { bars: true }).eligible, 4);
  const r = run(places);
  assert.equal(r.eligible, 2);
  assert.ok(all(r).length === 2 && all(r).every((p) => !p.bar));
});

test("같은 곳의 일부는 한 번만 쓰고, 음식점은 하루 두 곳까지만 넣는다", () => {
  const named = (name: string, km: number) => ({ ...place(km), name });
  const palace = markSites([named("덕수궁", 0), named("덕수궁 대한문", 0.1), named("덕수궁길", 0.1), named("덕수궁 분관", 5)], 1);
  assert.deepEqual(palace.map((p) => p.site), ["덕수궁", "덕수궁", "덕수궁길", "덕수궁 분관"]);
  assert.deepEqual(new Set(all(run(palace)).map((p) => p.name)).size, 2);
  assert.deepEqual(markSites([named("창덕궁 낙선재", 0), named("창덕궁 인정문", 0)], 1, ["창덕궁"]).map((p) => p.site), ["창덕궁", "창덕궁"]);
  const meals = Array.from({ length: 6 }, (_, i) => ({ ...place(i * 0.1), meal: true }));
  assert.ok(run(meals).plans.every((p) => p.days[0]!.places.length === 2));
});

test("코스가 모자라면 테마나 거리를 먼저 권하고, 편의시설 빼기는 다른 방법이 없을 때만 권한다", () => {
  const places = [place(0), place(0.1), place(0.2), ...Array.from({ length: 8 }, () => place(0.3, "미확인")), place(0.3, "확인됨", ["공원"]), place(0.4, "확인됨", ["공원"]), place(0.4, "확인됨", ["공원"])];
  const r = run(places);
  assert.equal(r.plans.length, 1);
  assert.deepEqual(r.hints.map((h) => h.text), ["테마에 '공원' 더하기"]);
  assert.equal(run(places, r.hints[0]!.choice).plans.length, r.hints[0]!.count);
});

const food = (km: number, status: Status = "확인됨"): Place => ({ ...place(km, status, ["맛집"]), meal: true, kind: "식당" });
const FOODIE = { interests: ["역사", "맛집"] };

test("맛집을 고르면 하루에 식당 한 곳을 넣고, 시설이 확인되지 않은 식당은 넣지 않는다", () => {
  const spots = Array.from({ length: 12 }, (_, i) => place(i * 0.1));
  const r = run([...spots, food(0.15), food(0.55), food(0.95), food(0.2, "미확인")], FOODIE);
  assert.equal(r.plans.length, 3);
  assert.ok(r.plans.every((p) => p.days[0]!.places.filter((x) => x.kind === "식당").length === 1 && !p.days[0]!.noFood));
  assert.ok(all(r).every((p) => p.needs.a!.status === "확인됨"));
});

test("갈 수 있는 거리에 조건에 맞는 식당이 없는 날만 noFood로 알린다", () => {
  const spots = [place(0), place(0.1), place(0.2)];
  const noFood = (places: Place[], part = {}) => run(places, { ...FOODIE, ...part }).plans[0]!.days[0]!.noFood;
  assert.equal(noFood([...spots, food(0.1, "미확인"), food(9)]), true);
  assert.equal(noFood([...spots, food(0.1)]), undefined);
  assert.equal(noFood(spots, { interests: ["역사"] }), undefined);
});
