import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { usablePlaces } from "../lib/photo-places.ts";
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
  const [defs, cond, rules, bars] = [await json("trips"), await json("conditions"), await json("plan-rules"), await json("bars")];
  const trips = await loadTrips(db, defs, cond);
  const places = await loadPlaces(db, cond, rules, bars, await json("seoul/photos"), undefined, await json("detail-notes"));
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
  assert.ok(places.length > 1000);
  assert.ok(places.every((p) => /^https:\/\/access\.visitkorea\.or\.kr\/bfvk_img\/call\?cmd=VIEW&id=[0-9a-f-]{36}$/.test(p.photo!)));
  assert.deepEqual(find("토속촌삼계탕").interests, ["맛집·식사"]);
  assert.deepEqual(find("카페 숲").interests, ["카페·휴식"]);
  assert.equal(find("정릉시장").interests.join(), "쇼핑·복합공간");
  assert.equal(find("덕수궁 대한문").site, "덕수궁");
  assert.equal(find("남대문 메사 (MESA)").interests.join(), "쇼핑·복합공간");
  assert.equal(find("창덕궁과 후원 [유네스코 세계유산]").zone, "종로구");
  assert.ok(!places.some((p) => /페어|서초구립반포도서관/.test(p.name)));
  // "자세히"는 짧다. 계단이나 흙길처럼 조심할 말이 있는 입구에는 모두 따로 적은 말이 있다.
  const notes: { name: string; need: string; short: string }[] = await json("detail-notes");
  for (const n of notes) assert.ok(places.some((p) => p.name === n.name && p.needs[n.need]!.short?.includes(n.short)), n.name);
  for (const p of places) {
    for (const n of Object.values(p.needs)) if (n.short) assert.ok(n.short.length <= 48 && /[○✕]/.test(n.short), `${p.name}: ${n.short}`);
    const text = p.needs.step!.facts.map((f) => f.text).join(" ").replace(/계단 없이|계단이 아니라|계단과 공연무대 단차제거|돌담길/g, "");
    if (/계단|흙|돌길|돌구간|가파|협소|좁|불가|비포장|자갈|모래/.test(text)) assert.ok(notes.some((n) => n.name === p.name && n.need === "step"), `${p.name}: ${text}`);
  }
  const choice = { bars: false, days: 3, transport: "대중교통", needs: ["lift", "toilet"], distance: "near", interests: ["궁궐·역사", "실내·전시"] };
  const plan = makePlans(places, choice, rules, String);
  assert.equal(plan.plans.length, 3);
  const used = plan.plans.flatMap((p) => p.days.flatMap((d) => d.places));
  assert.equal(new Set(used).size, used.length);
  // 술집 목록의 이름은 모두 실제 장소와 맞고, 술집을 넣지 않으면 추천에 나오지 않는다.
  assert.equal(places.filter((p) => p.bar).length, bars.places.length);
  const food = { ...choice, days: 7, needs: [], distance: "far", interests: ["맛집·식사", "카페·휴식"] };
  const dry = makePlans(places, food, rules, String);
  assert.equal(dry.plans.length, 3);
  assert.ok(dry.plans.every((p) => p.days.every((d) => d.places.every((x) => !x.bar))));
  assert.equal(makePlans(places, { ...food, bars: true }, rules, String).eligible - dry.eligible, bars.places.length);
  // 사진을 쓸 수 있는 곳은 모두 DB에 있고 번호가 겹치지 않는다. 사진이 없는 곳은 식당과 카페뿐이다.
  const photoPlaces = await json("photo-places");
  const usable = usablePlaces(places, photoPlaces);
  assert.equal(usable.filter((p) => p.photo).length, photoPlaces.kept.length + photoPlaces.added.length);
  assert.equal(new Set(usable.map((p) => p.id)).size, usable.length);
  assert.ok(usable.every((p) => p.photo ? p.photo.startsWith("https://tong.visitkorea.or.kr/") : p.kind !== "볼거리"));
  assert.ok(used.every((p) => p.needs.lift!.status === "확인됨" && p.needs.toilet!.status === "확인됨"));
});
