import type { PGlite } from "@electric-sql/pglite";

const TABLES = {
  장소: "places", 코스: "courses", "코스 방문 순서": "course_stops", "접근성 기록": "observations",
  "코스 접근성 메모": "course_access_notes", "장소 태그": "place_tags", "코스 태그": "course_tags",
  "구간 거리": "route_segments", "당사자 글": "stories", 출처: "sources",
} as const;

export async function countAll(db: PGlite): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [label, table] of Object.entries(TABLES)) {
    const { rows } = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
    out[label] = rows[0]!.n;
  }
  return out;
}

export type PlaceHit = { id: number; name: string; category: string | null; address: string | null };

export async function findPlaces(db: PGlite, word: string): Promise<PlaceHit[]> {
  const { rows } = await db.query<PlaceHit>(
    `SELECT id, name, category, address FROM places
      WHERE position(lower($1) in lower(name)) > 0 ORDER BY length(name), name LIMIT 5`, [word]);
  return rows;
}

export async function placeAccess(db: PGlite, id: number) {
  const { rows } = await db.query<{ feature: string; status: string; detail: string | null; url: string }>(
    `SELECT a.feature, a.status, a.detail, s.url FROM place_access a JOIN sources s ON s.id = a.source_id
      WHERE a.place_id = $1 AND a.original_status <> '미조사' ORDER BY a.feature`, [id]);
  return rows;
}
