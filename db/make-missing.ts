// 내려받은 장소 페이지에서 "없음"이라고 적힌 시설만 뽑아 data/seoul/missing-needs.json 에 저장한다. 페이지 자체는 저장하지 않는다.
// 사용법: node db/make-missing.ts "페이지 폴더(장소번호.html)" 확인한날짜(YYYY-MM-DD)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { missingNeeds } from "../lib/missing.ts";
import { parseKtoPage } from "./kto-page.ts";

const [dir, checkedOn] = process.argv.slice(2);
if (!dir || !/^\d{4}-\d{2}-\d{2}$/.test(checkedOn ?? "")) throw new Error("페이지 폴더와 확인한 날짜를 적어 주세요.");
const { needs } = JSON.parse(readFileSync(new URL("../data/conditions.json", import.meta.url), "utf8")) as { needs: { id: string; feature: string }[] };
const rows = readdirSync(dir).filter((f) => f.endsWith(".html")).sort()
  .map((f) => [f.replace(".html", ""), missingNeeds(parseKtoPage(readFileSync(`${dir}/${f}`, "utf8")).facts, needs)] as const).filter(([, list]) => list.length);
writeFileSync(new URL("../data/seoul/missing-needs.json", import.meta.url),
  `{\n"checkedOn": "${checkedOn}",\n"places": {\n${rows.map(([id, list]) => `${JSON.stringify(id)}: ${JSON.stringify(list)}`).join(",\n")}\n}\n}\n`);
for (const n of needs) console.log(n.id, rows.filter(([, list]) => list.includes(n.id)).length);
