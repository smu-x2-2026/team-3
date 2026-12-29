import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY, farthest, NEW_TRIP, readTrip, RESULT, viewFor, type Trip } from "./trip-memory.ts";

const full = { ...EMPTY, days: 2, transport: "대중교통", distance: "near", interests: ["예시 테마"] };
const answer = { plans: [{ title: "예시", interests: [], days: [] }, { title: "예시 2", interests: [], days: [] }], eligible: 1, hints: [] };

test("저장한 조건, 추천 코스, 보던 코스를 그대로 되살린다", () => {
  const trip: Trip = { view: RESULT, choice: full, answer, active: 1 };
  assert.deepEqual(readTrip(JSON.stringify(trip)), trip);
});

test("저장한 것이 없거나 깨졌으면 처음부터 시작한다", () => {
  for (const saved of [null, "", "{", "null", "3", "[]", "{}", '{"view":4,"choice":{"days":"2"}}']) assert.deepEqual(readTrip(saved), NEW_TRIP);
  assert.equal(readTrip(JSON.stringify({ view: 4, choice: full, answer: { plans: 1 }, active: 0 })).answer, null);
  assert.equal(readTrip(JSON.stringify({ view: 4, choice: full, answer, active: 9 })).active, 0);
});

test("덜 고른 단계를 건너뛰지 않는다", () => {
  assert.equal(farthest(EMPTY), 1);
  assert.equal(farthest({ ...full, distance: "" }), 2);
  assert.equal(farthest({ ...full, distance: "", transport: "휠체어·도보" }), RESULT);
  assert.equal(farthest({ ...full, interests: [] }), 3);
  assert.equal(viewFor(4, { ...full, interests: [] }), 3);
  assert.equal(viewFor(2, full), 2);
  assert.equal(viewFor(undefined, full), 1);
});
