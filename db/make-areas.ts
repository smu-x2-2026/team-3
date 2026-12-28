// 약도에 적을 동네 이름표를 만든다. 우리 장소의 주소에 있는 동 이름과 좌표로 위치를 잡는다.
// 사용법: node db/make-areas.ts
import { readFileSync, writeFileSync } from "node:fs";

type Row = { address: string | null; latitude: number | null; longitude: number | null };
const read = (name: string) => JSON.parse(readFileSync(new URL(`../data/seoul/${name}.json`, import.meta.url), "utf8")) as Row[];

const groups = new Map<string, { lat: number[]; lng: number[] }>();
for (const { address, latitude, longitude } of [...read("places"), ...read("added_places")]) {
  const zone = address?.match(/[가-힣]+구(?=\s)/)?.[0];
  const dong = address?.match(/\(([가-힣]+(?:동|로|가)?\d*(?:가|동|로)?)[,)]/)?.[1] ?? address?.match(/구 ([가-힣]+\d*(?:동|가)) /)?.[1];
  if (!zone || !dong || !/(동|로|가)$/.test(dong) || !latitude || !longitude) continue;
  const key = `${zone} ${dong}`;
  const g = groups.get(key) ?? { lat: [], lng: [] };
  g.lat.push(latitude); g.lng.push(longitude);
  groups.set(key, g);
}
const middle = (list: number[]) => Number(list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)]!.toFixed(5));
const areas = [...groups].sort(([a], [b]) => a.localeCompare(b, "ko")).map(([key, g]) => {
  const [zone, name] = key.split(" ");
  return { zone, name, lat: middle(g.lat), lng: middle(g.lng) };
});
writeFileSync(new URL("../data/areas.json", import.meta.url), `[\n${areas.map((a) => JSON.stringify(a)).join(",\n")}\n]\n`);
console.log(`동네 이름표: ${areas.length}개`);
