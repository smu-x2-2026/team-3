import { writeFile } from "node:fs/promises";
import { makeWebPlaces, WEB_PLACES } from "./web-places.ts";

const places = await makeWebPlaces();
await writeFile(WEB_PLACES, `[\n${places.map((p) => JSON.stringify(p)).join(",\n")}\n]\n`);
console.log(`웹이 읽는 장소 ${places.length}곳을 저장했어요`);
