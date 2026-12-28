import assert from "node:assert/strict";
import { test } from "node:test";
import { distanceKm, makePlans, type Place, type PlanChoice } from "./plan.ts";
import type { Status } from "./recommend.ts";

const RULES = {
  placesPerDay: 3, minPlacesPerDay: 2, walkKm: 1.5,
  distances: [{ id: "near", level: "하", km: 2 }, { id: "far", level: "상", km: null }],
  interests: [{ label: "역사" }, { label: "공원" }],
};
const CHOICE: PlanChoice = { days: 1, transport: "대중교통", needs: ["a"], distance: "near", interests: ["역사"] };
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
  assert.deepEqual(r.hints, ["'가' 빼기: 코스 3개를 볼 수 있어요."]);
  assert.deepEqual(run([]), { plans: [], eligible: 0, hints: [] });
});
