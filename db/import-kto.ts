// 내려받은 장소 페이지에서 사실만 뽑아 data/seoul/added_*.json 에 저장한다. 페이지 자체는 저장하지 않는다.
// 사용법: node db/import-kto.ts "페이지 폴더" 확인한날짜(YYYY-MM-DD)
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseKtoPage } from "./kto-page.ts";

const [dir, checkedOn] = process.argv.slice(2);
if (!dir || !/^\d{4}-\d{2}-\d{2}$/.test(checkedOn ?? "")) throw new Error("페이지 폴더와 확인한 날짜를 적어 주세요.");
type Listed = [type: string, cotId: string, placeId: string, name: string, url: string];
const list = JSON.parse(readFileSync(`${dir}/list.json`, "utf8")) as Listed[];

const places = new Map<string, object>();
const observations = new Map<string, object>();
let missing = 0;
for (const [type, cotId, originId, name] of list.sort((a, b) => (a[2] < b[2] ? -1 : 1))) {
  const file = `${dir}/${cotId}.html`;
  if (!existsSync(file)) { missing++; continue; }
  const page = parseKtoPage(readFileSync(file, "utf8"), name);
  if (!page.facts.length) { console.log(`시설 기록 없음: ${name}`); continue; }
  const category = type === "kto_food" ? (page.cafe ? "카페" : "음식점") : "관광지";
  places.set(originId, {
    origin_id: originId, category, address: page.address, website: page.website,
    latitude: page.latitude, longitude: page.longitude,
  });
  for (const f of page.facts) {
    const id = `KDP${createHash("sha256").update(`${originId}|${f.feature}`).digest("hex").slice(0, 18)}`;
    observations.set(id, {
      id, origin_id: originId, feature: f.feature, status: f.status, detail: f.detail || null,
      source_id: originId.replace(/^KTP/, "KTL"), source_date: null, checked_on: checkedOn,
    });
  }
}
for (const [name, rows] of [["added_places", places], ["added_observations", observations]] as const) {
  writeFileSync(new URL(`../data/seoul/${name}.json`, import.meta.url),
    `[\n${[...rows.values()].map((r) => JSON.stringify(r)).join(",\n")}\n]\n`);
  console.log(`${name}: ${rows.size}`);
}
console.log(`아직 받지 못한 페이지: ${missing}`);
