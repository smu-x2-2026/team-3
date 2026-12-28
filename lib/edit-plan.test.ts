import assert from "node:assert/strict";
import { test } from "node:test";
import { addPlace, movePlace, nearest, removePlace, searchPlaces } from "./edit-plan.ts";
import { naverRoute, toMeters } from "./naver.ts";
import { makeDay, type Place, type Plan } from "./plan.ts";

const place = (id: number, name: string, km: number, zone = "종로구"): Place => ({
  id, name, address: `서울특별시 ${zone} 어딘가`, zone, lat: 37.5 + km * 0.009, lng: 127, mapUrl: "", interests: [], needs: {},
});
const A = place(1, "경복궁", 0), B = place(2, "국립고궁박물관", 1), C = place(3, "카페 궁", 3, "중구");
const plan: Plan = { title: "", interests: [], days: [makeDay([A, B, C]), makeDay([place(4, "남산", 5)])] };
const names = (p: Plan, day = 0) => p.days[day]!.places.map((x) => x.name);

test("장소를 빼면 사이 거리를 다시 재고, 원래 코스와 다른 날은 그대로다", () => {
  const next = removePlace(plan, 0, 2);
  assert.deepEqual(names(next), ["경복궁", "카페 궁"]);
  assert.equal(next.days[0]!.km.length, 1);
  assert.ok(Math.abs(next.days[0]!.km[0]! - 3) < 0.02);
  assert.equal(next.days[1], plan.days[1]);
  assert.equal(plan.days[0]!.places.length, 3);
  const empty = removePlace(removePlace(next, 0, 1), 0, 3);
  assert.deepEqual([empty.days[0]!.places, empty.days[0]!.km], [[], []]);
});

test("장소를 이동이 가장 짧은 자리에 더하고, 코스에 이미 있으면 더하지 않는다", () => {
  const next = addPlace(plan, 1, place(5, "명동", 6));
  assert.deepEqual(names(next, 1), ["남산", "명동"]);
  assert.equal(next.days[1]!.km.length, 1);
  assert.equal(addPlace(plan, 1, A), plan);
  assert.deepEqual(names(addPlace(plan, 0, place(6, "사이", 2))), ["경복궁", "국립고궁박물관", "사이", "카페 궁"]);
  assert.deepEqual(names(addPlace({ ...plan, days: [makeDay([])] }, 0, A)), ["경복궁"]);
});

test("순서를 한 칸씩 바꾸고 거리를 다시 잰다. 끝에서는 그대로다", () => {
  const next = movePlace(plan, 0, 3, -1);
  assert.deepEqual(names(next), ["경복궁", "카페 궁", "국립고궁박물관"]);
  assert.ok(Math.abs(next.days[0]!.km[0]! - 3) < 0.02);
  assert.deepEqual(names(movePlace(plan, 0, 1, -1)), names(plan));
  assert.deepEqual(names(movePlace(plan, 0, 3, 1)), names(plan));
});

test("종류를 고르거나 '점심'처럼 치면 가까운 곳부터 찾고, 술집은 빼기로 했으면 보여 주지 않는다", () => {
  const kinds = [{ label: "식당", words: ["점심", "식당"] }];
  const list = [{ ...place(1, "먼 국수", 2), kind: "식당" }, { ...place(2, "가까운 국밥", 1), kind: "식당" }, { ...place(3, "호프", 0), kind: "식당", bar: "술집" }, { ...A, kind: "볼거리" }];
  const find = (query: string, kind?: string, bars = false) =>
    searchPlaces(list, { query, kind, near: [{ lat: 37.5, lng: 127 }], bars }, kinds).map((p) => p.name);
  assert.deepEqual(find("", "식당"), ["가까운 국밥", "먼 국수"]);
  assert.deepEqual(find("점심"), ["가까운 국밥", "먼 국수"]);
  assert.deepEqual(find("", "식당", true), ["호프", "가까운 국밥", "먼 국수"]);
  assert.deepEqual(find("호프"), ["호프"]);
  assert.deepEqual(find("국수", "식당"), ["먼 국수"]);
  assert.deepEqual(find("국수", "볼거리"), []);
});

test("띄어쓰기와 상관없이 이름과 주소로 찾는다", () => {
  const find = (q: string, near = { lat: 37.5, lng: 127 }) => searchPlaces([C, B, A], { query: q, near: [near], bars: false }, []).map((p) => p.name);
  assert.deepEqual(find("카페궁"), ["카페 궁"]);
  assert.deepEqual(find("궁"), ["경복궁", "국립고궁박물관", "카페 궁"]);
  assert.deepEqual(find("중구 카페"), ["카페 궁"]);
  assert.deepEqual(find(" "), []);
  assert.deepEqual(find("없는곳"), []);
});

test("네이버 길찾기 주소에 두 장소와 이동수단을 넣는다", () => {
  const [x, y] = toMeters({ lat: 37.5665, lng: 126.978 });
  assert.ok(Math.abs(x - 14135126) < 5 && Math.abs(y - 4518386) < 100);
  const url = naverRoute({ ...A, name: "가, 나" }, B, "휠체어·도보");
  assert.match(url, /^https:\/\/map\.naver\.com\/p\/directions\/[\d.]+,[\d.]+,[^,/]+,,\/[\d.]+,[\d.]+,[^,/]+,,\/-\/walk$/);
  assert.match(naverRoute(A, B, "자가용"), /\/car$/);
});

test("그날 장소 가운데 가장 가까운 곳과 거리를 알려 준다", () => {
  const close = nearest([A, B, C], place(9, "식당", 2.8))!;
  assert.equal(close.from.name, "카페 궁");
  assert.ok(Math.abs(close.km - 0.2) < 0.01);
  assert.equal(nearest([], A), null);
});
