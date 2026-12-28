import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { DATA_DIR, readCourses, saveCourses } from "./courses.ts";
import { countAll } from "./report.ts";
import { readSeoul } from "./seoul.ts";
import { readRules, tagCourses } from "./tagging.ts";

const db = await PGlite.create(fileURLToPath(DATA_DIR));
try {
  await saveCourses(db, await readCourses(), await readSeoul());
  await tagCourses(db, await readRules());
  console.log("저장했어요");
  console.table(await countAll(db));
} finally {
  await db.close();
}
