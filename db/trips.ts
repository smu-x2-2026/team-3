import type { PGlite } from "@electric-sql/pglite";
import type { Place } from "../lib/plan.ts";
import type { Fact, NeedInfo, Stop, Trip } from "../lib/recommend.ts";

export type TripDefs = {
  skipStops: string[];
  dayTrips: { course: string; part: number; styles: string[]; openUnknown?: boolean }[];
  longTrips: { course: string; parts: number[]; styles: string[] }[];
};
export type Conditions = {
  styles: string[];
  needs: { id: string; label: string; feature: string; detail: string; tag: string | null; tagEvidence: string }[];
  cautionDetail: string;
  officialLabels: string[];
};
type CourseRow = {
  id: string; title: string; source_url: string; checked_on: string; order_basis: string;
  caution: string | null; traveler: string | null;
};
type StopRow = {
  course_id: string; part: number; part_title: string | null; position: number; place_id: number;
  name: string; address: string | null; map_url: string | null;
};
type AccessRow = {
  place_id: number; feature: string; status: string; detail: string | null; url: string; checked_on: string;
};
type TagRow = {
  course_id: string; part: number; position: number; tag: string; evidence: string | null; caution: string | null;
};

type Need = Conditions["needs"][number];
type Found = { good: Fact[]; warn: Fact[] };
export type InterestRules = { exclude: string; interests: { label: string; match: string }[] };

// 장소마다 "확인됨"과 "주의" 근거를 찾는다. 근거가 없으면 미확인이다.
async function readAccess(db: PGlite, cond: Conditions) {
  const { rows } = await db.query<AccessRow>(
    `SELECT a.place_id, a.feature, a.status, a.detail, s.url, s.checked_on::text
       FROM place_access a JOIN sources s ON s.id = a.source_id
      WHERE a.status IN ('있음', '조건부') ORDER BY a.id`);
  const byPlace = Map.groupBy(rows, (a) => a.place_id);
  const caution = new RegExp(cond.cautionDetail);
  const cleanDetail = (detail: string) =>
    cond.officialLabels.reduce((text, label) => text.replaceAll(label, " "), detail).replace(/\s+/g, " ").trim();

  return (need: Need, placeId: number): Found => {
    const found: Found = { good: [], warn: [] };
    for (const a of byPlace.get(placeId) ?? []) {
      if (!new RegExp(need.feature).test(a.feature)) continue;
      const detail = a.detail ?? "";
      const name = a.feature.split(" / ").at(-1)!;
      const text = detail ? `${name}: ${cleanDetail(detail)}` : `${name} 있음`;
      const fact = { text, url: a.url, checkedOn: a.checked_on };
      if ([...found.good, ...found.warn].some((f) => f.text.replace(/\s/g, "") === text.replace(/\s/g, ""))) continue;
      if (a.status === "조건부" || caution.test(detail)) found.warn.push(fact);
      else if (new RegExp(need.detail).test(detail)) found.good.push(fact);
    }
    return found;
  };
}

const toInfo = ({ good, warn }: Found): NeedInfo =>
  ({ status: warn.length ? "주의" : good.length ? "확인됨" : "미확인", facts: [...warn, ...good] });

// 코스를 짤 때 쓰는 장소: 위치를 알고, 관심사가 하나라도 있는 관광지.
export async function loadPlaces(db: PGlite, cond: Conditions, rules: InterestRules): Promise<Place[]> {
  const access = await readAccess(db, cond);
  const { rows } = await db.query<{ id: number; name: string; address: string; map_url: string | null; lat: number; lng: number }>(
    `SELECT id, name, address, map_url, latitude AS lat, longitude AS lng FROM places
      WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND address IS NOT NULL ORDER BY id`);
  return rows.filter((p) => !new RegExp(rules.exclude).test(p.name)).map((p) => ({
    id: p.id, name: p.name, address: p.address, lat: p.lat, lng: p.lng,
    zone: p.address.match(/[가-힣]+구(?=\s)/)?.[0] ?? "서울",
    mapUrl: p.map_url ?? `https://map.naver.com/p/search/${encodeURIComponent(p.name)}`,
    interests: rules.interests.filter((i) => new RegExp(i.match).test(p.name)).map((i) => i.label),
    needs: Object.fromEntries(cond.needs.map((n) => [n.id, toInfo(access(n, p.id))])),
  })).filter((p) => p.interests.length > 0);
}

export async function loadTrips(db: PGlite, defs: TripDefs, cond: Conditions): Promise<Trip[]> {
  const access = await readAccess(db, cond);
  const [courses, stops, tags] = await Promise.all([
    db.query<CourseRow>(`SELECT id, title, source_url, checked_on::text, order_basis, caution, traveler FROM courses`),
    db.query<StopRow>(`SELECT s.course_id, s.part, s.part_title, s.position, p.id AS place_id, p.name, p.address, p.map_url
                         FROM course_stops s JOIN places p ON p.id = s.place_id ORDER BY s.course_id, s.part, s.position`),
    db.query<TagRow>(`SELECT course_id, part, position, tag, evidence, caution FROM stop_tags
                       WHERE evidence IS NOT NULL OR caution IS NOT NULL`),
  ]);
  const courseById = new Map(courses.rows.map((c) => [c.id, c]));

  function needInfo(need: Need, stop: StopRow, course: CourseRow): NeedInfo {
    const found = access(need, stop.place_id);
    for (const t of tags.rows) {
      if (t.course_id !== stop.course_id || t.part !== stop.part || t.position !== stop.position || t.tag !== need.tag) continue;
      const fact = { url: course.source_url, checkedOn: course.checked_on };
      if (t.caution) found.warn.push({ ...fact, text: t.caution });
      if (t.evidence && new RegExp(need.tagEvidence).test(t.evidence)) found.good.push({ ...fact, text: t.evidence });
    }
    return toInfo(found);
  }

  function build(courseId: string, parts: number[], styles: string[], single: boolean, openUnknown = false): Trip {
    const course = courseById.get(courseId);
    if (!course) throw new Error(`코스를 찾을 수 없습니다: ${courseId}`);
    const days = parts.map((part) => {
      const rows = stops.rows.filter((s) => s.course_id === courseId && s.part === part && !defs.skipStops.includes(s.name));
      if (!rows.length) throw new Error(`방문 장소가 없습니다: ${courseId} ${part}`);
      return {
        label: rows[0]!.part_title,
        stops: rows.map((s): Stop => ({
          name: s.name,
          address: s.address,
          mapUrl: s.map_url ?? `https://map.naver.com/p/search/${encodeURIComponent(s.name)}`,
          needs: Object.fromEntries(cond.needs.map((n) => [n.id, needInfo(n, s, course)])),
        })),
      };
    });
    const part = single && days[0]!.label ? ` (${days[0]!.label})` : "";
    return {
      id: `${courseId}:${parts.join("-")}`, courseId, title: course.title + part, days, styles,
      firsthand: course.traveler !== null, orderBasis: course.order_basis, caution: course.caution,
      openUnknown,
      sourceUrl: course.source_url, checkedOn: course.checked_on,
    };
  }

  return [
    ...defs.dayTrips.map((d) => build(d.course, [d.part], d.styles, true, d.openUnknown)),
    ...defs.longTrips.map((d) => build(d.course, d.parts, d.styles, false)),
  ];
}
