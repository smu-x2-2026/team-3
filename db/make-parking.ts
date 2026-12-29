// 내려받은 장소 페이지에서 주차장이 있는지만 뽑아 data/seoul/parking.json 에 저장한다. 페이지 자체는 저장하지 않는다.
// 사용법: node db/make-parking.ts "페이지 폴더(장소번호.html)" 확인한날짜(YYYY-MM-DD)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { parkingStatus, type ParkingNote } from "../lib/parking.ts";
import { parseKtoPage } from "./kto-page.ts";

const [dir, checkedOn] = process.argv.slice(2);
if (!dir || !/^\d{4}-\d{2}-\d{2}$/.test(checkedOn ?? "")) throw new Error("페이지 폴더와 확인한 날짜를 적어 주세요.");
const notes = new Map((JSON.parse(readFileSync(new URL("../data/parking-notes.json", import.meta.url), "utf8")) as ParkingNote[]).map((n) => [n.id, n]));
const files = readdirSync(dir).filter((f) => f.endsWith(".html")).sort();
const rows = files.map((f) => {
  const id = f.replace(".html", "");
  return [id, parkingStatus(parseKtoPage(readFileSync(`${dir}/${f}`, "utf8")).facts, notes.get(id))] as const;
}).filter(([, status]) => status);
writeFileSync(new URL("../data/seoul/parking.json", import.meta.url),
  `{\n"checkedOn": "${checkedOn}",\n"places": {\n${rows.map(([id, status]) => `${JSON.stringify(id)}: ${JSON.stringify(status)}`).join(",\n")}\n}\n}\n`);
const count = (status: string) => rows.filter(([, s]) => s === status).length;
console.log(`있음 ${count("있음")}곳, 없음 ${count("없음")}곳, 미확인 ${files.length - rows.length}곳`);
