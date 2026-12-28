import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { DATA_DIR, listStops } from "./courses.ts";
import { countAll, findPlaces, placeAccess } from "./report.ts";

async function showAll(db: PGlite) {
  let current = "";
  for (const r of await listStops(db)) {
    if (r.course_id !== current) {
      current = r.course_id;
      console.log(`\n■ ${r.title}\n  출처: ${r.source_url}`);
    }
    console.log(`  ${r.position}. ${r.place} - ${r.access_note ?? "미확인"}`);
  }
  console.log("\n저장된 전체 개수");
  console.table(await countAll(db));
}

async function showPlaces(db: PGlite, word: string) {
  const places = await findPlaces(db, word);
  if (!places.length) console.log(`"${word}"가 들어간 장소가 없어요.`);
  for (const p of places) {
    console.log(`\n■ ${p.name} (${p.category ?? "분류 미확인"})\n  주소: ${p.address ?? "미확인"}`);
    const access = await placeAccess(db, p.id);
    if (!access.length) console.log("  접근성: 미확인");
    for (const a of access) console.log(`  ${a.feature}: ${a.status}${a.detail ? ` - ${a.detail}` : ""}`);
    if (access[0]) console.log(`  출처: ${access[0].url}`);
  }
}

const word = process.argv.slice(2).join(" ").trim();
if (!existsSync(DATA_DIR)) {
  console.log("아직 저장한 코스가 없어요. 먼저 npm.cmd run db:seed 를 실행해 주세요.");
} else {
  const db = await PGlite.create(fileURLToPath(DATA_DIR));
  try {
    await (word ? showPlaces(db, word) : showAll(db));
  } finally {
    await db.close();
  }
}
