import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { listStops, readCourses, saveCourses } from "./courses.ts";
import { countAll } from "./report.ts";
import { mergePlaces, readSeoul } from "./seoul.ts";

test("서울 자료를 두 번 넣어도 개수가 같고, 빠진 기록이 없다", async () => {
  const db = await PGlite.create();
  const [courses, seoul] = [await readCourses(), await readSeoul()];
  await saveCourses(db, courses, seoul);
  const first = await countAll(db);
  await saveCourses(db, courses, seoul);
  assert.deepEqual(await countAll(db), first);

  assert.equal(first["접근성 기록"], seoul.observations.length);
  assert.equal(first["코스"], seoul.courses.length + courses.length);
  assert.equal(first["코스 방문 순서"], seoul.course_stops.length + courses.flatMap((c) => c.stops).length);
  assert.equal(first["코스 접근성 메모"], seoul.course_access_notes.length);
  assert.equal(first["출처"], seoul.sources.length);
  const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM place_origins");
  assert.equal(rows[0]!.n, seoul.places.length);
  // 당사자 코스 5개는 그대로 있다.
  assert.equal(new Set((await listStops(db)).map((r) => r.course_id)).size, courses.length);
  await db.close();
});

test("띄어쓰기만 다른 장소와 별명은 한 곳으로 묶고, 빈칸을 서로 채운다", () => {
  const base = { region: "서울", category: null, website: null, map_url: null };
  const { places, origins } = mergePlaces(
    [
      { ...base, origin_id: "KSP1", name: "가나 공원", address: "주소", latitude: 37, longitude: 127 },
      { ...base, origin_id: "KTP1", name: "가나공원", address: null, latitude: null, longitude: null },
      { ...base, origin_id: "KSP2", name: "별명", address: null, latitude: null, longitude: null },
    ],
    { 별명: "가나공원" },
  );
  assert.equal(places.length, 1);
  assert.equal(origins.length, 3);
  assert.deepEqual([places[0]!.name, places[0]!.address, places[0]!.latitude], ["가나공원", "주소", 37]);
});

test("옮긴 글에 전화번호가 없다", async () => {
  const seoul = await readSeoul();
  const text = [...seoul.observations, ...seoul.place_tags, ...seoul.course_tags, ...seoul.course_access_notes,
    ...seoul.courses, ...seoul.route_segments, ...seoul.stories]
    .flatMap((r) => [r.detail, r.note, r.summary, r.title, r.evidence_note]).filter(Boolean).join("\n");
  assert.doesNotMatch(text, /(?<!\d)0\d{1,2}[-.) ]?\d{3,4}[-. ]?\d{4}|(?<!\d)1[568]\d{2}[-. ]\d{4}/);
});
