import { readFile } from "node:fs/promises";
import type { PGlite } from "@electric-sql/pglite";
import { placeKey, readAliases } from "./places.ts";
import { type SeoulData, saveSeoul } from "./seoul.ts";

export type Stop = { place: string; access_note: string | null };
export type Course = {
  id: string;
  title: string;
  area: string;
  source_url: string;
  source_kind: string;
  traveler: string | null;
  companions: string | null;
  published_on: string | null;
  checked_on: string;
  order_basis: string;
  summary: string;
  caution: string | null;
  stops: Stop[];
};
export type StopRow = {
  course_id: string;
  title: string;
  source_url: string;
  position: number;
  place: string;
  access_note: string | null;
};

export const DATA_DIR = new URL("../.pgdata/", import.meta.url);

export async function readCourses(): Promise<Course[]> {
  return JSON.parse(await readFile(new URL("../data/courses.json", import.meta.url), "utf8"));
}

export function checkCourses(courses: Course[]): void {
  for (const c of courses) {
    if (!/^https?:\/\//.test(c.source_url ?? "")) throw new Error(`${c.id}: 출처 주소가 없습니다`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.checked_on ?? "")) throw new Error(`${c.id}: 확인한 날짜가 없습니다`);
    if (!c.stops?.length) throw new Error(`${c.id}: 방문 장소가 없습니다`);
  }
}

// 여러 번 실행해도 같은 결과가 나온다. 중간에 실패하면 전부 되돌린다.
export async function saveCourses(db: PGlite, courses: Course[], seoul?: SeoulData): Promise<void> {
  checkCourses(courses);
  const aliases = await readAliases();
  await db.exec(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
  await db.transaction(async (tx) => {
    // 예전에 별명으로 저장한 장소는 새로 만들지 않고 이름만 바꾼다.
    for (const [from, to] of Object.entries(aliases)) {
      await tx.query(
        `UPDATE places SET name = $2, place_key = $3
          WHERE place_key = $1 AND NOT EXISTS (SELECT 1 FROM places WHERE place_key = $3)`,
        [placeKey(from), to, placeKey(to)],
      );
    }
    if (seoul) await saveSeoul(tx, seoul);
    for (const c of courses) {
      await tx.query(
        `INSERT INTO courses (id, title, area, source_url, source_kind, traveler, companions,
                              published_on, checked_on, order_basis, summary, caution)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title, area = EXCLUDED.area, source_url = EXCLUDED.source_url,
           source_kind = EXCLUDED.source_kind, traveler = EXCLUDED.traveler,
           companions = EXCLUDED.companions, published_on = EXCLUDED.published_on,
           checked_on = EXCLUDED.checked_on, order_basis = EXCLUDED.order_basis,
           summary = EXCLUDED.summary, caution = EXCLUDED.caution`,
        [c.id, c.title, c.area, c.source_url, c.source_kind, c.traveler, c.companions,
          c.published_on, c.checked_on, c.order_basis, c.summary, c.caution],
      );
      await tx.query("DELETE FROM course_stops WHERE course_id = $1 AND position > $2", [c.id, c.stops.length]);
      for (const [i, stop] of c.stops.entries()) {
        const name = aliases[stop.place] ?? stop.place;
        await tx.query(
          "INSERT INTO places (place_key, name) VALUES ($1, $2) ON CONFLICT (place_key) DO NOTHING",
          [placeKey(name), name],
        );
        // 내용이 바뀐 장소만 지우고 새로 넣는다. 이때 옛 내용으로 붙인 이름표도 함께 지워진다.
        await tx.query(
          `DELETE FROM course_stops s USING places p
            WHERE s.course_id = $1 AND s.position = $2 AND p.id = s.place_id
              AND (p.place_key <> $3 OR s.access_note IS DISTINCT FROM $4)`,
          [c.id, i + 1, placeKey(name), stop.access_note],
        );
        await tx.query(
          `INSERT INTO course_stops (course_id, position, place_id, access_note)
           SELECT $1, $2, id, $4 FROM places WHERE place_key = $3
           ON CONFLICT (course_id, part, position) DO NOTHING`,
          [c.id, i + 1, placeKey(name), stop.access_note],
        );
      }
    }
  });
}

export async function listStops(db: PGlite): Promise<StopRow[]> {
  const { rows } = await db.query<StopRow>(
    `SELECT c.id AS course_id, c.title, c.source_url, s.position, p.name AS place, s.access_note
       FROM courses c
       JOIN course_stops s ON s.course_id = c.id
       JOIN places p ON p.id = s.place_id
      WHERE c.traveler IS NOT NULL -- 직접 다녀온 사람의 글만
      ORDER BY c.id, s.position`,
  );
  return rows;
}
