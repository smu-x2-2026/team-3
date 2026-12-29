import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "../data/plan-names.json" with { type: "json" };
import { makeDay, type Place, type Plan } from "./plan.ts";
import { namePlan, namePlans } from "./plan-name.ts";

let id = 0;
const place = (name: string, kind = "볼거리", zone = "종로구", interests: string[] = []): Place =>
  ({ id: ++id, name, address: "", zone, lat: 37.5, lng: 127, mapUrl: "", kind, interests, needs: {} });
const plan = (...days: Place[][]): Plan => ({ title: "", interests: [], days: days.map((d) => makeDay(d)) });
const name = (...days: Place[][]) => namePlan(plan(...days), [], rules).title;

test("코스에 든 장소의 특징으로 이름을 짓고, 조사를 받침에 맞춘다", () => {
  assert.equal(name([place("경복궁"), place("삼청공원")]), "종로 궁궐과 공원을 둘러보는");
  assert.equal(name([place("도산공원", "볼거리", "강남구"), place("해남낙지", "식당", "강남구")]), "강남 공원 들러 낙지 맛보는");
  assert.equal(name([place("국립현대미술관 덕수궁", "볼거리", "중구"), place("덕수궁", "볼거리", "중구")]), "궁궐과 미술관을 둘러보는");
});

test("지역이 다르면 한 지역 이름만 붙이지 않는다", () => {
  assert.equal(name([place("경복궁"), place("도산공원", "볼거리", "강남구")]), "궁궐과 공원을 둘러보는");
  assert.equal(name([place("낙산공원")], [place("도산공원", "볼거리", "강남구")]), "종로와 강남 공원을 만나는");
});

test("이름은 정한 길이 안이고, 비슷한 코스끼리도 겹치지 않는다", () => {
  const same = () => plan([place("낙산공원"), place("해남낙지", "식당"), place("탑골공원")]);
  const titles = namePlans([same(), same(), same()], rules).map((p) => p.title);
  assert.equal(new Set(titles).size, 3);
  assert.equal(new Set(titles.map((t) => t.replace(/ (둘러보는|만나는)$/, ""))).size, 3, titles.join()); // 끝말만 다른 이름도 안 된다
  assert.ok(titles.every((t) => t.length >= rules.minLength && t.length <= rules.maxLength), titles.join());
});

test("메뉴를 모르는 식당은 맛을 지어내지 않고, 장소가 없으면 없다고 적는다", () => {
  assert.equal(name([place("낙산공원"), place("오늘식탁", "식당")]), "종로 공원 들러 식사하는");
  assert.equal(name([place("만복국수집", "식당")]), "종로에서 식사를 즐기는");
  assert.equal(name([]), "아직 장소가 없는");
});
