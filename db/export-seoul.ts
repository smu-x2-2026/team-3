// 직접 모은 SQLite DB에서 서울 자료만 뽑아 data/seoul/ 에 저장한다. 원본은 읽기만 한다.
// 사용법: npm run db:export -- "원본 DB 파일 경로"
import { mkdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const path = process.argv[2];
if (!path) throw new Error("원본 DB 파일 경로를 적어 주세요.");
const src = new DatabaseSync(path, { readOnly: true });
type Row = Record<string, string | number | null>;

const PHONE = /(?<!\d)(?:0\d{1,2}[-.) ]?\d{3,4}[-. ]?\d{4}|1[568]\d{2}[-. ]\d{4})(?:[~/]\d+)*/g;
let phones = 0;
const clean = (v: string | number | null) =>
  typeof v !== "string"
    ? v
    : v
        .replace(/[\uFEFF\u200B]/g, "")
        .replace(PHONE, () => (phones++, "(전화번호 뺌)"))
        // 제목에 든 사람 이름은 옮기지 않는다.
        .replace(/살 [가-힣]{2,4}이의 /, "살 아이의 ")
        .replace(/\[[가-힣]{2,4}의 무장애 여행\]/, "[무장애 여행]")
        .trim();

const P = "SELECT place_id FROM places WHERE region LIKE '서울%'";
const C = "SELECT course_id FROM courses WHERE region LIKE '서울%'";
const queries: Record<string, string> = {
  places: `SELECT p.place_id AS origin_id, p.name, p.region, p.category, p.map_search_url AS map_url,
             COALESCE(k.address, d.address) AS address, COALESCE(k.website, d.website) AS website,
             CAST(k.latitude AS REAL) AS latitude, CAST(k.longitude AS REAL) AS longitude
           FROM places p LEFT JOIN kto_directory_details k ON k.place_id = p.place_id
           LEFT JOIN place_details d ON d.place_id = p.place_id
           WHERE p.place_id IN (${P}) ORDER BY 1`,
  observations: `SELECT observation_id AS id, place_id AS origin_id, feature, status, detail, source_id,
                   source_date, checked_on FROM observations WHERE place_id IN (${P}) ORDER BY 1`,
  courses: `SELECT c.course_id AS id, c.title, c.region AS area, c.style, c.note, c.source_id,
              s.url AS source_url, s.source_type AS source_kind, c.source_date, s.checked_on
            FROM courses c JOIN sources s USING (source_id) WHERE c.course_id IN (${C}) ORDER BY 1`,
  course_stops: `SELECT * FROM (
                   SELECT course_id, 1 AS part, NULL AS part_title, "order" AS position, place_id AS origin_id
                     FROM course_stops WHERE course_id IN (${C})
                   UNION ALL
                   SELECT v.course_id, DENSE_RANK() OVER (PARTITION BY v.course_id ORDER BY v.title, v.variant_id),
                          v.title, s.position, s.place_id
                     FROM course_variants v JOIN course_variant_stops s USING (variant_id)
                    WHERE v.course_id IN (${C})) ORDER BY 1, 2, 4`,
  course_access_notes: `SELECT course_id, position, field, detail FROM course_access_notes
                        WHERE course_id IN (${C}) ORDER BY 1, 2`,
  place_tags: `SELECT entity_id AS origin_id, tag_id, basis, source_id, note FROM tag_assignments
               WHERE entity_type = 'places' AND entity_id IN (${P}) ORDER BY 1, 2`,
  course_tags: `SELECT entity_id AS course_id, tag_id, basis, source_id, note FROM tag_assignments
                WHERE entity_type = 'courses' AND entity_id IN (${C}) ORDER BY 1, 2`,
  stories: `SELECT story_id AS id, place_name, region, experience_type, summary, source_id, source_date, checked_on
            FROM stories WHERE region LIKE '서울%' ORDER BY 1`,
  route_segments: `SELECT route_id AS id, c.course_id, r.segment, r.distance, r.unit, r.travel_minutes,
                     r.evidence_note, r.source_id FROM route_evidence r JOIN courses c USING (source_id)
                   WHERE c.course_id IN (${C}) ORDER BY 1`,
};

// 고유번호와 주소(URL)는 건드리지 않고, 사람이 읽는 글만 정리한다.
const TEXT = new Set(["name", "title", "note", "detail", "summary", "segment", "evidence_note",
  "address", "part_title", "place_name"]);
const out: Record<string, Row[]> = {};
for (const [name, sql] of Object.entries(queries)) {
  out[name] = (src.prepare(sql).all() as Row[]).map((r) =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k, TEXT.has(k) ? clean(v) : v])),
  );
}

const usedTags = new Set([...out.place_tags!, ...out.course_tags!].map((r) => r.tag_id));
out.tags = (src.prepare("SELECT tag_id AS id, dimension, label FROM tags ORDER BY 1").all() as Row[])
  .filter((t) => usedTags.has(t.id!));
const usedSources = new Set(Object.values(out).flat().map((r) => r.source_id).filter(Boolean));
out.sources = (src.prepare(
  "SELECT source_id AS id, title, source_type AS kind, publisher, url, source_date, checked_on FROM sources ORDER BY 1",
).all() as Row[])
  .filter((s) => usedSources.has(s.id!))
  // 매체 이름만 남기고 글쓴이 이름은 뺀다.
  .map((s) => ({ ...s, title: clean(s.title!), publisher: String(s.publisher ?? "").split(" / ")[0] || null }));

mkdirSync(new URL("../data/seoul/", import.meta.url), { recursive: true });
for (const [name, rows] of Object.entries(out)) {
  const body = `[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`;
  writeFileSync(new URL(`../data/seoul/${name}.json`, import.meta.url), body);
  console.log(`${name}: ${rows.length}`);
}
console.log(`글에서 뺀 전화번호: ${phones}개`);
src.close();
