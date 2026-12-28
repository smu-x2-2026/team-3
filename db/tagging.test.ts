import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readCourses, saveCourses } from "./courses.ts";
import { readRules, tagByRules, tagCourses } from "./tagging.ts";

// 글을 사람이 읽고 정한 답. 여기 없는 칸은 모두 미확인이다.
const CONFIRMED = [
  "명동성당/경사로·엘리베이터", "명동성당/화장실", "N서울타워/경사로·엘리베이터", "N서울타워/화장실",
  "청와대 녹지원/휴식 공간", "청와대 본관/경사로·엘리베이터", "은평역사한옥박물관/화장실",
  "하늘공원/휠체어", "하늘공원/화장실", "노을공원/화장실",
  "국립중앙박물관/경사로·엘리베이터", "전쟁기념관/경사로·엘리베이터",
];
const CAUTION = [
  "N서울타워/계단 없음", "청와대 영빈관/계단 없음", "진관사/휠체어", "진관사/화장실", "하늘공원/짧은 도보",
];

test("코스 5개의 이름표가 사람이 읽은 답과 같고, 근거는 글에 있는 문장이다", async () => {
  const rules = await readRules();
  const got = (await readCourses()).flatMap((c) =>
    c.stops.flatMap((s) => tagByRules(s.access_note, rules).map((t) => ({ ...t, key: `${s.place}/${t.tag}`, note: s.access_note }))));
  assert.deepEqual(got.filter((t) => t.status === "확인됨").map((t) => t.key).sort(), [...CONFIRMED].sort());
  assert.deepEqual(got.filter((t) => t.caution).map((t) => t.key).sort(), [...CAUTION].sort());
  for (const t of got) for (const s of [t.evidence, t.caution]) if (s) assert.ok(t.note!.includes(s));
});

test("글이 없거나 불편하다고 하면 확인됨이 아니다", async () => {
  const rules = await readRules();
  assert.ok(tagByRules(null, rules).every((t) => t.status === "미확인"));
  const status = (note: string, tag: string) => tagByRules(note, rules).find((t) => t.tag === tag)!.status;
  assert.equal(status("수유실이 없다.", "수유실"), "미확인");
  assert.equal(status("화장실은 글에 없다.", "화장실"), "미확인");
  assert.equal(status("계단이 없다.", "계단 없음"), "확인됨");
});

test("다시 저장해도 이름표가 남고, 글이 바뀐 장소의 이름표만 지워진다", async () => {
  const db = await PGlite.create();
  const courses = await readCourses();
  const count = async () => (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM stop_tags")).rows[0]!.n;
  await saveCourses(db, courses);
  await tagCourses(db, await readRules());
  await tagCourses(db, await readRules());
  const all = courses.flatMap((c) => c.stops).length * 8;
  assert.equal(await count(), all);
  await saveCourses(db, courses);
  assert.equal(await count(), all);
  const changed = structuredClone(courses);
  changed[0]!.stops[0]!.access_note = "새 내용이다.";
  await saveCourses(db, changed);
  assert.equal(await count(), all - 8);
  await db.close();
});
