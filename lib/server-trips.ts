import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import bars from "../data/bars.json";
import notes from "../data/detail-notes.json";
import conditions from "../data/conditions.json";
import rules from "../data/plan-rules.json";
import picked from "../data/place-tips.json";
import missing from "../data/seoul/missing-needs.json";
import parking from "../data/seoul/parking.json";
import photos from "../data/seoul/photos.json";
import written from "../data/short-tips.json";
import visit from "../data/seoul/visit_tips.json";
import { loadPlaces } from "../db/trips.ts";
import type { Place } from "./plan.ts";

export class NoDataError extends Error {}

let cached: Promise<Place[]> | null = null;

// 자료를 한 번 읽고 DB를 바로 닫는다. 그래야 웹을 켜 둔 채로도 데이터 넣기를 할 수 있다.
async function read(): Promise<Place[]> {
  const dir = join(process.cwd(), ".pgdata");
  if (!existsSync(dir)) throw new NoDataError();
  const db = await PGlite.create(dir);
  try {
    return await loadPlaces(db, conditions, rules, bars, photos, { picked, visit, parking, missing, written }, notes);
  } finally {
    await db.close();
  }
}

export function getPlaces(): Promise<Place[]> {
  cached ??= read().catch((error) => {
    cached = null; // 실패는 기억하지 않는다. 다시 누르면 새로 읽는다.
    throw error;
  });
  return cached;
}
