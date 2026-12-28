import assert from "node:assert/strict";
import { test } from "node:test";
import { recommend, type Status, type Trip } from "./recommend.ts";

const NEEDS = [{ id: "a", label: "가" }, { id: "b", label: "나" }];
const STYLES = ["역사·문화", "자연·휴식", "먹거리"];
const trip = (id: string, style: string, stops: Record<string, Status>[], extra: Partial<Trip> = {}): Trip => ({
  id, courseId: id, title: id, styles: [style], firsthand: false, orderBasis: "", caution: null, openUnknown: false,
  sourceUrl: "", checkedOn: "", ...extra,
  days: [{ label: null, stops: stops.map((s) => ({
    name: "곳", address: null, mapUrl: "",
    needs: Object.fromEntries(Object.entries(s).map(([k, status]) => [k, { status, facts: [] }])) })) }],
});
const ids = (r: ReturnType<typeof recommend>) => r.picks.map((p) => p.trip.id);
const run = (trips: Trip[], needs: string[] = [], interests: string[] = [], days = 1) =>
  recommend(trips, { needs, days, interests }, NEEDS, STYLES);

test("서로 다른 스타일로 3개까지만, 고른 관심사를 먼저 보여 준다", () => {
  const trips = [trip("h1", "역사·문화", [{}]), trip("h2", "역사·문화", [{}]), trip("n", "자연·휴식", [{}]), trip("f", "먹거리", [{}])];
  assert.deepEqual(ids(run(trips, [], ["먹거리"])), ["f", "h1", "n"]);
});

test("미확인이나 주의만 있는 코스는 추천하지 않는다", () => {
  const trips = [trip("ok", "역사·문화", [{ a: "확인됨" }]), trip("x", "자연·휴식", [{ a: "미확인" }]), trip("w", "먹거리", [{ a: "주의" }])];
  assert.deepEqual(ids(run(trips, ["a"])), ["ok"]);
});

test("확인된 곳이 많은 코스가 앞서고, 주의가 있으면 뒤로 간다", () => {
  const trips = [
    trip("half", "역사·문화", [{ a: "확인됨" }, { a: "미확인" }]),
    trip("warn", "역사·문화", [{ a: "확인됨" }, { a: "주의" }]),
    trip("full", "역사·문화", [{ a: "확인됨" }, { a: "확인됨" }])];
  assert.deepEqual(ids(run(trips, ["a"])), ["full", "half", "warn"]);
});

test("문을 여는지 모르는 코스는 뒤로 보내고, 같은 코스는 한 번만 보여 준다", () => {
  const trips = [
    trip("closed", "역사·문화", [{ a: "확인됨" }], { openUnknown: true }),
    trip("p1", "역사·문화", [{ a: "확인됨" }], { courseId: "same" }),
    trip("p2", "자연·휴식", [{ a: "확인됨" }], { courseId: "same" })];
  assert.deepEqual(ids(run(trips, ["a"])), ["p1", "closed"]);
});

test("3개보다 적으면 억지로 채우지 않고 무엇을 바꾸면 되는지 알려 준다", () => {
  const trips = [trip("1", "역사·문화", [{ a: "확인됨", b: "확인됨" }]), trip("2", "자연·휴식", [{ a: "확인됨" }]), trip("3", "먹거리", [{ a: "확인됨" }])];
  const r = run(trips, ["a", "b"]);
  assert.equal(r.picks.length, 1);
  assert.deepEqual(r.hints, ["조건에서 '나' 빼기: 코스 3개를 볼 수 있어요."]);
  assert.deepEqual(run(trips, [], [], 2), { picks: [], hints: ["여행 기간을 당일로 바꾸기: 코스 3개를 볼 수 있어요."] });
});
