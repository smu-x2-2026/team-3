// 내려받은 장소 페이지에서 꿀팁을 뽑아 data/seoul/visit_tips.json 에 저장한다. 페이지 자체는 저장하지 않는다.
// 사용법: node db/make-tips.ts "페이지 폴더(장소번호.html)" 확인한날짜(YYYY-MM-DD)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { visitTips } from "./visit-tips.ts";

const [dir, checkedOn] = process.argv.slice(2);
if (!dir || !/^\d{4}-\d{2}-\d{2}$/.test(checkedOn ?? "")) throw new Error("페이지 폴더와 확인한 날짜를 적어 주세요.");
const rows = readdirSync(dir).filter((f) => f.endsWith(".html")).sort()
  .map((f) => [f.replace(".html", ""), visitTips(readFileSync(`${dir}/${f}`, "utf8"))] as const).filter(([, tips]) => tips.length);
writeFileSync(new URL("../data/seoul/visit_tips.json", import.meta.url),
  `{\n"checkedOn": "${checkedOn}",\n"places": {\n${rows.map(([id, tips]) => `${JSON.stringify(id)}: ${JSON.stringify(tips)}`).join(",\n")}\n}\n}\n`);
console.log(`꿀팁이 있는 장소: ${rows.length}곳`);
