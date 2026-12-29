// 웹이 읽는 장소 자료를 만든다. Vercel에는 DB가 없어서, DB에서 한 번 뽑아 파일로 둔다.
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { usablePlaces } from "../lib/photo-places.ts";
import { markSites, markTypes, type Place } from "../lib/plan.ts";
import { readCourses, saveCourses } from "./courses.ts";
import { readSeoul } from "./seoul.ts";
import { readRules, tagCourses } from "./tagging.ts";
import { loadPlaces } from "./trips.ts";

export const WEB_PLACES = new URL("../data/web-places.json", import.meta.url);
const json = async (name: string) => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"));

export async function makeWebPlaces(): Promise<Place[]> {
  const [conditions, rules, bars, photos, notes, types, photoPlaces] = await Promise.all(
    ["conditions", "plan-rules", "bars", "seoul/photos", "detail-notes", "place-types", "photo-places"].map(json));
  const [picked, visit, parking, missing, written] = await Promise.all(
    ["place-tips", "seoul/visit_tips", "seoul/parking", "seoul/missing-needs", "short-tips"].map(json));
  // 메모리에만 잠깐 만드는 DB라 내 컴퓨터의 .pgdata는 건드리지 않는다.
  const db = await PGlite.create();
  try {
    await saveCourses(db, await readCourses(), await readSeoul());
    await tagCourses(db, await readRules());
    const places = await loadPlaces(db, conditions, rules, bars, photos, { picked, visit, parking, missing, written }, notes);
    // 장소가 바뀌었으니 같은 곳과 종류를 다시 표시한다.
    return markTypes(markSites(usablePlaces(places, photoPlaces), rules.siteKm, rules.sites), types);
  } finally {
    await db.close();
  }
}
