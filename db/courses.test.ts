import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readAliases } from "./places.ts";
import { checkCourses, listStops, readCourses, saveCourses } from "./courses.ts";

test("두 번 저장해도 중복되지 않고 원본과 같다", async () => {
  const db = await PGlite.create();
  const courses = await readCourses();
  const aliases = await readAliases();
  await saveCourses(db, courses);
  const first = await listStops(db);
  await saveCourses(db, courses);
  assert.deepEqual(await listStops(db), first);

  const expected = courses
    .flatMap((c) => c.stops.map((s, i) => [c.id, c.source_url, i + 1, aliases[s.place] ?? s.place, s.access_note]))
    .sort((a, b) => (a[0]! < b[0]! ? -1 : a[0]! > b[0]! ? 1 : Number(a[2]) - Number(b[2])));
  assert.deepEqual(first.map((r) => [r.course_id, r.source_url, r.position, r.place, r.access_note]), expected);
  await db.close();
});

test("출처 주소가 없으면 저장하지 않는다", async () => {
  const [course] = await readCourses();
  assert.throws(() => checkCourses([{ ...course!, source_url: "" }]), /출처 주소/);
});

test("중간에 실패하면 앞의 내용도 저장하지 않는다", async () => {
  const db = await PGlite.create();
  const [a, b] = await readCourses();
  // 같은 출처 주소를 두 코스에 넣으면 DB가 거절한다.
  await assert.rejects(saveCourses(db, [a!, { ...b!, source_url: a!.source_url }]));
  assert.equal((await listStops(db)).length, 0);
  await db.close();
});
