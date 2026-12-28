import { readFile } from "node:fs/promises";
import type { PGlite } from "@electric-sql/pglite";
import { listStops } from "./courses.ts";

export type TagRules = {
  tags: { tag: string; yes: string; caution: string }[];
  notInArticle: string;
  notNegative: string;
  negative: string;
};
export type TagResult = { tag: string; status: "확인됨" | "미확인"; evidence: string | null; caution: string | null };

export const PRACTICE = "예시(연습용 규칙)";

export async function readRules(): Promise<TagRules> {
  return JSON.parse(await readFile(new URL("../data/tag-rules.json", import.meta.url), "utf8"));
}

// AI를 부르지 않고 낱말만 보고 붙인다. 글에 없거나 불편하다는 말이 있으면 "확인됨"으로 하지 않는다.
export function tagByRules(note: string | null, rules: TagRules): TagResult[] {
  const sentences = (note ?? "").split(/(?<=다\.)\s+/).filter((s) => s && !new RegExp(rules.notInArticle).test(s));
  const isNegative = (s: string) =>
    new RegExp(rules.negative).test(s.replace(new RegExp(rules.notNegative, "g"), ""));
  return rules.tags.map(({ tag, yes, caution }) => {
    const warn = sentences.find((s) => new RegExp(caution).test(s) && isNegative(s)) ?? null;
    const good = sentences.find((s) => new RegExp(yes).test(s) && !isNegative(s)) ?? null;
    return { tag, status: good && !warn ? "확인됨" : "미확인", evidence: warn ? null : good, caution: warn };
  });
}

export async function tagCourses(db: PGlite, rules: TagRules) {
  const rows = (await listStops(db)).flatMap((s) =>
    tagByRules(s.access_note, rules).map((t) => ({ course_id: s.course_id, part: 1, position: s.position, ...t })),
  );
  await db.query(
    `INSERT INTO stop_tags (course_id, part, position, tag, status, evidence, caution, method)
     SELECT course_id, part, position, tag, status, evidence, caution, $2
       FROM jsonb_to_recordset($1::jsonb) AS r(course_id text, part integer, position integer, tag text,
            status text, evidence text, caution text)
     ON CONFLICT (course_id, part, position, tag) DO UPDATE SET status = EXCLUDED.status,
       evidence = EXCLUDED.evidence, caution = EXCLUDED.caution, method = EXCLUDED.method`,
    [JSON.stringify(rows), PRACTICE],
  );
  return rows;
}
