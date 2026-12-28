import { readFile } from "node:fs/promises";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { type Aliases, placeKey, readAliases } from "./places.ts";

type Row = Record<string, string | number | null>;
const FILES = [
  "places", "sources", "tags", "observations", "courses", "course_stops", "course_access_notes",
  "place_tags", "course_tags", "route_segments", "stories",
] as const;
export type SeoulData = Record<(typeof FILES)[number], Row[]>;

export async function readSeoul(): Promise<SeoulData> {
  const read = async (f: string): Promise<Row[]> =>
    JSON.parse(await readFile(new URL(`../data/seoul/${f}.json`, import.meta.url), "utf8"));
  const data = Object.fromEntries(await Promise.all(FILES.map(async (f) => [f, await read(f)]))) as SeoulData;
  // 나중에 장소 페이지에서 더 받은 주소, 위치, 시설 기록을 합친다(db/import-kto.ts).
  const added = new Map((await read("added_places")).map((p) => [p.origin_id, p]));
  data.places = data.places.map((p) => ({ ...p, ...added.get(p.origin_id!) }));
  const known = new Set(data.places.map((p) => p.origin_id));
  data.observations = [...data.observations, ...(await read("added_observations")).filter((o) => known.has(o.origin_id!))];
  return data;
}

// 띄어쓰기만 다르거나 별명인 장소를 하나로 묶는다. 비어 있는 칸은 다른 기록으로 채운다.
export function mergePlaces(rows: Row[], aliases: Aliases): { places: Row[]; origins: Row[] } {
  // 한국관광공사 목록(KTP)의 이름과 분류를 먼저 쓴다.
  const rank = (r: Row) => (String(r.origin_id).startsWith("KTP") ? 0 : String(r.origin_id).startsWith("P") ? 1 : 2);
  const places = new Map<string, Row>();
  const origins: Row[] = [];
  for (const r of [...rows].sort((a, b) => rank(a) - rank(b))) {
    const name = aliases[String(r.name)] ?? String(r.name);
    const key = placeKey(name);
    origins.push({ origin_id: r.origin_id!, place_key: key });
    const kept = places.get(key) ?? { place_key: key, name };
    for (const k of ["region", "category", "address", "website", "map_url"]) kept[k] ??= r[k] ?? null;
    // 위도와 경도는 같은 기록에서 함께 가져온다.
    if (kept.latitude == null && r.latitude != null && r.longitude != null) {
      kept.latitude = r.latitude;
      kept.longitude = r.longitude;
    }
    places.set(key, kept);
  }
  return { places: [...places.values()], origins };
}

const json = (rows: Row[]) => [JSON.stringify(rows)];

export async function saveSeoul(tx: Transaction | PGlite, data: SeoulData): Promise<void> {
  const { places, origins } = mergePlaces(data.places, await readAliases());

  await tx.query(
    `INSERT INTO places (place_key, name, region, category, address, website, map_url, latitude, longitude)
     SELECT place_key, name, region, category, address, website, map_url, latitude, longitude
       FROM jsonb_to_recordset($1::jsonb) AS r(place_key text, name text, region text, category text, address text,
            website text, map_url text, latitude double precision, longitude double precision)
     ON CONFLICT (place_key) DO UPDATE SET name = EXCLUDED.name, region = EXCLUDED.region,
       category = EXCLUDED.category, address = EXCLUDED.address, website = EXCLUDED.website,
       map_url = EXCLUDED.map_url, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude`, json(places));
  await tx.query(
    `INSERT INTO place_origins (origin_id, place_id)
     SELECT r.origin_id, p.id FROM jsonb_to_recordset($1::jsonb) AS r(origin_id text, place_key text)
       JOIN places p USING (place_key)
     ON CONFLICT (origin_id) DO UPDATE SET place_id = EXCLUDED.place_id`, json(origins));
  await tx.query(
    `INSERT INTO sources SELECT * FROM jsonb_to_recordset($1::jsonb)
       AS r(id text, title text, kind text, publisher text, url text, source_date text, checked_on date)
     ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, kind = EXCLUDED.kind, publisher = EXCLUDED.publisher,
       url = EXCLUDED.url, source_date = EXCLUDED.source_date, checked_on = EXCLUDED.checked_on`, json(data.sources));
  await tx.query(
    `INSERT INTO tags SELECT * FROM jsonb_to_recordset($1::jsonb) AS r(id text, dimension text, label text)
     ON CONFLICT (id) DO UPDATE SET dimension = EXCLUDED.dimension, label = EXCLUDED.label`, json(data.tags));
  await tx.query(
    `INSERT INTO observations (id, place_id, feature, status, detail, source_id, source_date, checked_on)
     SELECT r.id, o.place_id, r.feature, r.status, r.detail, r.source_id, r.source_date, r.checked_on
       FROM jsonb_to_recordset($1::jsonb) AS r(id text, origin_id text, feature text, status text, detail text,
            source_id text, source_date text, checked_on date) JOIN place_origins o USING (origin_id)
     ON CONFLICT (id) DO UPDATE SET place_id = EXCLUDED.place_id, feature = EXCLUDED.feature,
       status = EXCLUDED.status, detail = EXCLUDED.detail, source_id = EXCLUDED.source_id,
       source_date = EXCLUDED.source_date, checked_on = EXCLUDED.checked_on`, json(data.observations));

  const withStops = new Set(data.course_stops.map((s) => s.course_id));
  const courses = data.courses.map((c) => ({
    ...c, order_basis: withStops.has(c.id!) ? "기관이 소개한 순서" : "순서 정보 없음",
  }));
  await tx.query(
    `INSERT INTO courses (id, title, area, source_url, source_kind, published_on, checked_on, order_basis, summary)
     SELECT id, title, area, source_url, source_kind,
            CASE WHEN source_date ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN source_date::date END, checked_on, order_basis, note
       FROM jsonb_to_recordset($1::jsonb) AS r(id text, title text, area text, source_url text, source_kind text,
            source_date text, checked_on date, order_basis text, note text)
     ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, area = EXCLUDED.area, source_url = EXCLUDED.source_url,
       source_kind = EXCLUDED.source_kind, published_on = EXCLUDED.published_on, checked_on = EXCLUDED.checked_on,
       order_basis = EXCLUDED.order_basis, summary = EXCLUDED.summary`, json(courses));
  await tx.query(
    `INSERT INTO course_stops (course_id, part, part_title, position, place_id)
     SELECT r.course_id, r.part, r.part_title, r.position, o.place_id
       FROM jsonb_to_recordset($1::jsonb) AS r(course_id text, part integer, part_title text, position integer,
            origin_id text) JOIN place_origins o USING (origin_id)
     ON CONFLICT (course_id, part, position) DO UPDATE SET part_title = EXCLUDED.part_title,
       place_id = EXCLUDED.place_id`, json(data.course_stops));
  await tx.query(
    `INSERT INTO course_access_notes
     SELECT * FROM jsonb_to_recordset($1::jsonb) AS r(course_id text, position integer, field text, detail text)
     ON CONFLICT (course_id, position) DO UPDATE SET field = EXCLUDED.field, detail = EXCLUDED.detail`,
    json(data.course_access_notes));
  // 합쳐진 장소에 같은 태그가 두 번 있으면 하나만 남긴다.
  await tx.query(
    `INSERT INTO place_tags (place_id, tag_id, basis, source_id, note)
     SELECT DISTINCT ON (o.place_id, r.tag_id) o.place_id, r.tag_id, r.basis, r.source_id, r.note
       FROM jsonb_to_recordset($1::jsonb) AS r(origin_id text, tag_id text, basis text, source_id text, note text)
       JOIN place_origins o USING (origin_id) ORDER BY o.place_id, r.tag_id, r.origin_id
     ON CONFLICT (place_id, tag_id) DO UPDATE SET basis = EXCLUDED.basis, source_id = EXCLUDED.source_id,
       note = EXCLUDED.note`, json(data.place_tags));
  await tx.query(
    `INSERT INTO course_tags
     SELECT * FROM jsonb_to_recordset($1::jsonb) AS r(course_id text, tag_id text, basis text, source_id text, note text)
     ON CONFLICT (course_id, tag_id) DO UPDATE SET basis = EXCLUDED.basis, source_id = EXCLUDED.source_id,
       note = EXCLUDED.note`, json(data.course_tags));
  await tx.query(
    `INSERT INTO route_segments
     SELECT * FROM jsonb_to_recordset($1::jsonb) AS r(id text, course_id text, segment text, distance double precision,
            unit text, travel_minutes double precision, evidence_note text, source_id text)
     ON CONFLICT (id) DO UPDATE SET segment = EXCLUDED.segment, distance = EXCLUDED.distance, unit = EXCLUDED.unit,
       travel_minutes = EXCLUDED.travel_minutes, evidence_note = EXCLUDED.evidence_note`, json(data.route_segments));
  await tx.query(
    `INSERT INTO stories
     SELECT * FROM jsonb_to_recordset($1::jsonb) AS r(id text, place_name text, region text, experience_type text,
            summary text, source_id text, source_date text, checked_on date)
     ON CONFLICT (id) DO UPDATE SET summary = EXCLUDED.summary, source_date = EXCLUDED.source_date`, json(data.stories));
}
