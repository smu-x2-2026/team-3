import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { makePlans } from "../lib/plan.ts";
import { recommend } from "../lib/recommend.ts";
import { readCourses, saveCourses } from "./courses.ts";
import { readSeoul } from "./seoul.ts";
import { readRules, tagCourses } from "./tagging.ts";
import { loadPlaces, loadTrips } from "./trips.ts";

const json = async (name: string) => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"));

test("실제 자료로 코스를 만들고 추천한다", async () => {
  const db = await PGlite.create();
  await saveCourses(db, await readCourses(), await readSeoul());
  await tagCourses(db, await readRules());
  const [defs, cond, rules] = [await json("trips"), await json("conditions"), await json("plan-rules")];
  const trips = await loadTrips(db, defs, cond);
  const places = await loadPlaces(db, cond, rules);
  await db.close();

  assert.equal(trips.length, defs.dayTrips.length + defs.longTrips.length);
  const stops = trips.flatMap((t) => t.days.flatMap((d) => d.stops));
  for (const s of stops) {
    assert.doesNotMatch(s.name, /중식|점심|저녁|석식|귀가/);
    for (const info of Object.values(s.needs)) {
      assert.equal(info.status === "미확인", info.facts.length === 0);
      for (const f of info.facts) assert.match(f.url, /^https?:\/\//);
    }
  }
  const status = (title: string, stop: string, need: string) =>
    trips.find((t) => t.title === title)!.days[0]!.stops.find((s) => s.name === stop)!.needs[need]!.status;
  assert.equal(status("진관사와 은평한옥마을", "진관사(서울)", "toilet"), "주의");
  assert.equal(status("강서 역사문화", "가양삼계탕", "step"), "미확인");
  assert.equal(status("강서 역사문화", "허준박물관", "nursing"), "확인됨");
  // 경사로만 적힌 글은 엘리베이터가 있다는 근거가 아니다.
  const lift = trips.find((t) => t.courseId === "seoul-citytour-lowfloor")!.days[0]!.stops.find((s) => s.name === "서울 명동성당")!.needs.lift!;
  assert.ok(lift.facts.every((f) => !f.text.includes("경사로")));

  const r = recommend(trips, { needs: ["step", "toilet"], days: 1, interests: [] }, cond.needs, cond.styles);
  assert.deepEqual(r.picks.map((p) => p.style), cond.styles);

  // v7처럼 장소를 골라 코스를 짠다.
  const find = (name: string) => places.find((p) => p.name === name)!;
  assert.ok(places.length > 300);
  assert.equal(find("남대문 메사 (MESA)").interests.join(), "쇼핑·복합공간");
  assert.equal(find("창덕궁과 후원 [유네스코 세계유산]").zone, "종로구");
  assert.ok(!places.some((p) => /페어|서초구립반포도서관/.test(p.name)));
  const choice = { days: 3, transport: "대중교통", needs: ["lift", "toilet"], distance: "near", interests: ["궁궐·역사", "실내·전시"] };
  const plan = makePlans(places, choice, rules, String);
  assert.equal(plan.plans.length, 3);
  const used = plan.plans.flatMap((p) => p.days.flatMap((d) => d.places));
  assert.equal(new Set(used).size, used.length);
  assert.ok(used.every((p) => p.needs.lift!.status === "확인됨" && p.needs.toilet!.status === "확인됨"));
});
