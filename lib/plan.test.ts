import assert from "node:assert/strict";
import { test } from "node:test";
import typeRules from "../data/place-types.json" with { type: "json" };
import { distanceKm, makePlans, markSites, markTypes, type Place, type PlanChoice } from "./plan.ts";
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

const named = (name: string, km: number, interests = ["역사"], kind = "볼거리"): Place => ({ ...place(km, "확인됨", interests), name, kind });

test("이름만 다르고 사실상 같은 장소는 하루에 한 번만 넣는다", () => {
  const places = markTypes([
    named("반포한강공원", 0), named("잠원한강공원", 0.1), named("뚝섬한강공원", 0.2), named("세빛섬", 0.3),
    named("도산공원", 0.4), named("서울숲", 0.5), named("리움미술관", 0.6), named("갤러리 현대", 0.7), named("남산서울타워", 0.8),
  ], typeRules);
  assert.deepEqual(places.map((p) => p.type), ["한강", "한강", "한강", "한강", "공원", "공원", "미술관", "미술관", "전망대"]);
  for (const p of run(places, { days: 1 }).plans) for (const d of p.days) {
    assert.equal(new Set(d.places.map((x) => x.type)).size, d.places.length, d.places.map((x) => x.name).join());
  }
  // 한강공원밖에 없으면 억지로 코스를 만들지 않는다.
  assert.equal(run(places.slice(0, 4)).plans.length, 0);
});

test("같은 메뉴와 먹자골목 안의 식당은 같은 종류로 보고, 메뉴를 모르면 묶지 않는다", () => {
  const types = markTypes([
    named("신당동 떡볶이타운", 0, ["맛집"], "식당"), named("우정", 0.1, ["맛집"], "식당"), named("오늘식탁", 5, ["맛집"], "식당"),
    named("이화감자국", 9, ["맛집"], "식당"), named("원조 감자탕", 12, ["맛집"], "식당"),
  ], typeRules).map((p) => p.type);
  assert.deepEqual(types, ["떡볶이", "떡볶이", undefined, "감자탕", "감자탕"]);
});

test("야경은 하루의 마지막에 두고, 너무 먼 곳은 억지로 넣지 않는다", () => {
  const rules = { ...RULES, tiringKm: 6, nightInterest: "야경" };
  const go = (places: Place[]) => makePlans(places, { ...CHOICE, distance: "far", interests: ["역사", "야경"] }, rules, String).plans[0]!.days[0]!.places.map((p) => p.name);
  assert.equal(go([named("전망", 0, ["야경"]), named("고택", 0.5), named("성곽", 1)]).at(-1), "전망");
  assert.ok(!go([named("전망", 0, ["야경"]), named("고택", 0.5), named("먼 곳", 30)]).includes("먼 곳"));
});

test("다른 날에도 되도록 다른 종류를 넣고, 다른 종류가 없을 때만 되풀이한다", () => {
  const places = markTypes([
    named("반포한강공원", 0), named("도산공원", 0.2), named("리움미술관", 0.4),
    named("잠원한강공원", 0.6), named("남산서울타워", 0.8), named("북촌한옥마을", 1), named("전쟁기념관", 1.2),
  ], typeRules);
  const [first] = run(places, { days: 2 }).plans;
  assert.equal(first!.days.flatMap((d) => d.places).filter((p) => p.type === "한강").length, 1);
});

test("테마를 더 골라도 하루에 가는 장소가 줄지 않는다", () => {
  const history = [0, 0.3, 0.6].map((km) => place(km));
  const popular = [20, 20.3].map((km) => ({ ...place(km, "확인됨", ["역사", "공원"]), featured: true }));
  const count = (interests: string[]) => run([...history, ...popular], { interests }).plans[0]!.days[0]!.places.length;
  assert.equal(count(["역사"]), 3);
  assert.equal(count(["역사", "공원"]), 3);
});

test("덜 찬 날에는 남은 장소를 가운데에도 넣는다", () => {
  const r = run([place(0), place(1.9), place(3.8)]);
  assert.equal(all(r).length, 3);
});

test("서울 어디든을 골라도 가까운 곳이 있으면 가까운 곳을 고른다", () => {
  const start = [place(0), place(0.3)];
  const near = place(1);
  const far = { ...place(5.5), featured: true };
  const r = run([...start, near, far], { distance: "far" });
  assert.deepEqual(new Set(r.plans[0]!.days[0]!.places), new Set([...start, near]));
});

test("서울 어디든이면 가까운 식당을 먼저 넣고, 가까운 식당이 없을 때는 먼 식당도 넣는다", () => {
  const sights = [0, 0.3, 0.6].map((km) => place(km));
  const food = (km: number) => ({ ...place(km, "확인됨", ["맛집"]), meal: true, kind: "식당" });
  const eat = (foods: Place[], distance: string) => makePlans([...sights, ...foods], { ...CHOICE, distance, interests: ["역사", "맛집"] }, { ...RULES, tiringKm: 6 }, () => "가").plans[0]!.days[0]!;
  const [near, far] = [food(1), food(9)];
  assert.deepEqual(eat([far, near], "far").places.filter((p) => p.kind === "식당"), [near]);
  assert.deepEqual(eat([far], "far").places.filter((p) => p.kind === "식당"), [far]);
  assert.ok(eat([far], "near").places.every((p) => p.kind !== "식당")); // 거리를 고르면 그 안에서만 고른다
  assert.equal(eat([far], "near").noFood, true);
});

test("식당과 카페는 대여가 없어도 쓰지만 볼거리는 꼭 있어야 하고, 턱 없는 식당을 먼저 고른다", () => {
  const rules = { ...RULES, sightOnlyNeeds: ["rent"], stepNeed: "a" };
  const spot = (km: number, kind: string, step: Status, rent: Status): Place => ({
    ...place(km, step, kind === "볼거리" ? ["역사"] : ["맛집"]), kind, meal: kind !== "볼거리",
    needs: { a: { status: step, facts: [] }, rent: { status: rent, facts: [] } },
  });
  const plan = (places: Place[], needs: string[]) => makePlans(places, { ...CHOICE, needs, interests: ["역사", "맛집"] }, rules, () => "가");
  const sights = [spot(0, "볼거리", "확인됨", "확인됨"), spot(0.3, "볼거리", "확인됨", "확인됨")];
  const noRent = spot(0.2, "볼거리", "확인됨", "미확인");
  const [bumpy, flat, cafe] = [spot(0.5, "식당", "미확인", "미확인"), spot(1, "식당", "확인됨", "미확인"), spot(0.6, "카페", "확인됨", "미확인")];
  const r = plan([...sights, noRent, bumpy, flat], ["rent"]);
  assert.equal(r.eligible, 4);
  assert.deepEqual(all(r).filter((p) => p.kind === "식당"), [flat]);
  assert.equal(plan([...sights, cafe], ["rent"]).eligible, 3);
  assert.equal(plan([...sights, bumpy], ["a", "rent"]).eligible, 2); // 턱 없음을 골랐으면 식당도 꼭 지킨다
});

test("고른 대여가 있는 식당이 갈 수 있는 거리에 있으면 조금 더 멀어도 먼저 고른다", () => {
  const spot = (km: number, kind: string, rent: Status): Place => ({
    ...place(km, "확인됨", kind === "볼거리" ? ["역사"] : ["맛집"]), kind, meal: kind !== "볼거리",
    needs: { a: { status: "확인됨", facts: [] }, rent: { status: rent, facts: [] } },
  });
  const [none, unsure, has] = [spot(0.4, "식당", "없음"), spot(0.5, "식당", "미확인"), spot(1.5, "식당", "확인됨")];
  const places = [spot(0, "볼거리", "확인됨"), spot(0.3, "볼거리", "확인됨"), none, unsure, has];
  const eat = (needs: string[]) => makePlans(places, { ...CHOICE, needs, interests: ["역사", "맛집"] }, { ...RULES, sightOnlyNeeds: ["rent"], stepNeed: "a" }, () => "가")
    .plans[0]!.days[0]!.places.filter((p) => p.kind === "식당");
  assert.deepEqual(eat(["rent"]), [has]);
  assert.ok(!eat(["a"]).includes(has)); // 고르지 않았으면 가까운 곳이 먼저다
});

test("볼거리 테마도 골랐으면 먹는 곳만 있는 날보다 볼거리가 있는 날을 먼저 쓴다", () => {
  const eat = (km: number, kind: string, theme: string) => ({ ...place(km, "확인됨", [theme]), kind, meal: true });
  const near = [eat(0, "식당", "맛집"), eat(0.1, "카페", "카페")];
  const r = run([...near, eat(1.5, "식당", "맛집"), { ...place(3), kind: "볼거리" }], { interests: ["역사", "맛집", "카페"] });
  assert.ok(r.plans[0]!.days[0]!.places.some((p) => p.kind === "볼거리"));
});
