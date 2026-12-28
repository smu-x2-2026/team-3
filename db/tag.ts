import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { DATA_DIR, listStops, readCourses, saveCourses } from "./courses.ts";
import { readSeoul } from "./seoul.ts";
import { PRACTICE, readRules, tagCourses } from "./tagging.ts";

const db = await PGlite.create(fileURLToPath(DATA_DIR));
try {
  await saveCourses(db, await readCourses(), await readSeoul());
  const tags = await tagCourses(db, await readRules());
  console.log(`${PRACTICE} - 진짜 AI가 읽은 결과가 아니에요`);
  let current = "";
  for (const s of await listStops(db)) {
    if (s.title !== current) console.log(`\n■ ${(current = s.title)}`);
    console.log(`  ${s.position}. ${s.place}`);
    const mine = tags.filter((t) => t.course_id === s.course_id && t.position === s.position);
    for (const t of mine) {
      if (t.status === "확인됨") console.log(`     [${t.tag}] 확인됨 - "${t.evidence}"`);
      if (t.caution) console.log(`     [${t.tag}] 주의 - "${t.caution}"`);
    }
    console.log(`     나머지 ${mine.filter((t) => t.status === "미확인" && !t.caution).length}개는 미확인`);
  }
  const count = (f: (t: (typeof tags)[number]) => boolean) => tags.filter(f).length;
  console.log(`\n모두 ${tags.length}칸: 확인됨 ${count((t) => t.status === "확인됨")}, 주의 ${count((t) => !!t.caution)}, ` +
    `나머지 미확인 ${count((t) => t.status === "미확인" && !t.caution)}`);
} finally {
  await db.close();
}
