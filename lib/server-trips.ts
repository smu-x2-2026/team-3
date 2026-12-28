import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import conditions from "../data/conditions.json";
import rules from "../data/plan-rules.json";
import tripDefs from "../data/trips.json";
import { loadPlaces, loadTrips } from "../db/trips.ts";
import type { Place } from "./plan.ts";
import type { Trip } from "./recommend.ts";

export class NoDataError extends Error {}
type Data = { places: Place[]; trips: Trip[] };

let cached: Promise<Data> | null = null;

// 자료를 한 번 읽고 DB를 바로 닫는다. 그래야 웹을 켜 둔 채로도 데이터 넣기를 할 수 있다.
async function read(): Promise<Data> {
  const dir = join(process.cwd(), ".pgdata");
  if (!existsSync(dir)) throw new NoDataError();
  const db = await PGlite.create(dir);
  try {
    return { places: await loadPlaces(db, conditions, rules), trips: await loadTrips(db, tripDefs, conditions) };
  } finally {
    await db.close();
  }
}

export function getData(): Promise<Data> {
  cached ??= read().catch((error) => {
    cached = null; // 실패는 기억하지 않는다. 다시 누르면 새로 읽는다.
    throw error;
  });
  return cached;
}
