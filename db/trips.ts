import type { PGlite } from "@electric-sql/pglite";
import { shortTip } from "../lib/brief.ts";
import { shortDetail, type DetailNote } from "../lib/detail.ts";
import type { Parking } from "../lib/parking.ts";
import typeRules from "../data/place-types.json" with { type: "json" };
import { markSites, markTypes, type Place } from "../lib/plan.ts";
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
export type InterestRules = { siteKm: number; sites: string[]; exclude: string; interests: { label: string; match: string; category?: string }[] };

const PHOTO_URL = "https://access.visitkorea.or.kr/bfvk_img/call?cmd=VIEW&id=";
export type TipList = {
  picked: { places: string[]; url: string; checkedOn: string; tips: string[]; short: string[] }[]; // 읽고 고른 꿀팁. short가 화면에 보이는 짧은 말
  visit: { checkedOn: string; places: Record<string, string[]> }; // 장소 페이지에서 뽑은 이용 정보
  parking: { checkedOn: string; places: Record<string, string> }; // 주차장이 있는지. 적혀 있지 않은 곳은 미확인
  missing: { checkedOn: string; places: Record<string, string[]> }; // 출처에 "없음"이라고 적힌 시설
  written: Record<string, string>; // 규칙으로 줄이기 어려운 이용 정보의 짧은 말
};
export type BarList = { places: { name: string; status: string }[] };

// 장소마다 "확인됨"과 "주의" 근거를 찾는다. 근거가 없으면 미확인이다.
async function readAccess(db: PGlite, cond: Conditions) {
  const { rows } = await db.query<AccessRow>(
    `SELECT a.place_id, a.feature, a.status, a.detail, s.url, COALESCE(o.checked_on, s.checked_on)::text AS checked_on
       FROM place_access a JOIN sources s ON s.id = a.source_id JOIN observations o ON o.id = a.id
      WHERE a.status IN ('있음', '조건부') ORDER BY a.id`);
  const byPlace = Map.groupBy(rows, (a) => a.place_id);
  const caution = new RegExp(cond.cautionDetail);
  const cleanDetail = (detail: string) =>
    cond.officialLabels.reduce((text, label) => text.replace(new RegExp(`${label}:?`, "g"), " "), detail).replace(/\s+/g, " ").trim();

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

// 코스를 짤 때 쓰는 장소: 위치를 알고, 관심사가 하나라도 있는 관광지, 음식점, 카페.
export async function loadPlaces(db: PGlite, cond: Conditions, rules: InterestRules, bars: BarList, photos: Record<string, string>, tips?: TipList, notes: DetailNote[] = []): Promise<Place[]> {
  const access = await readAccess(db, cond);
  const origins = await db.query<{ origin_id: string; place_id: number }>(`SELECT origin_id, place_id FROM place_origins ORDER BY origin_id`);
  const photoOf = new Map(origins.rows.filter((o) => photos[o.origin_id]).map((o) => [o.place_id, PHOTO_URL + photos[o.origin_id]]));
  const source = await db.query<{ id: string; url: string }>(`SELECT id, url FROM sources`);
  const urlOf = new Map(source.rows.map((s) => [s.id, s.url]));
  const visitOf = new Map(origins.rows.flatMap((o) => {
    const [found, url] = [tips?.visit.places[o.origin_id], urlOf.get(o.origin_id.replace(/^KTP/, "KTL"))];
    return found && url ? [[o.place_id, found.map((text) => ({ text: shortTip(text, tips!.written), url, checkedOn: tips!.visit.checkedOn }))] as const] : [];
  }));
  // 같은 장소가 여러 번 적혀 있으면 "있음"을 먼저 쓴다.
  const parkingOf = new Map<number, { status: Parking; url: string }>();
  for (const { origin_id, place_id } of origins.rows) {
    const [status, url] = [tips?.parking.places[origin_id], urlOf.get(origin_id.replace(/^KTP/, "KTL"))];
    if ((status === "있음" || status === "없음") && url && parkingOf.get(place_id)?.status !== "있음") parkingOf.set(place_id, { status, url });
  }
  // 있다는 근거가 없고 출처에 "없음"이라고 적힌 시설은 미확인이 아니라 없음이다.
  const missingOf = new Map<number, { needs: Set<string>; url: string }>();
  for (const { origin_id, place_id } of origins.rows) {
    const [list, url] = [tips?.missing.places[origin_id], urlOf.get(origin_id.replace(/^KTP/, "KTL"))];
    if (list && url) missingOf.set(place_id, { needs: new Set([...(missingOf.get(place_id)?.needs ?? []), ...list]), url });
  }
  const tipsOf = (p: { id: number; name: string }) => [
    ...(tips?.picked ?? []).filter((t) => t.places.includes(p.name)).flatMap((t) => t.short.map((text) => ({ text, url: t.url, checkedOn: t.checkedOn }))),
    ...(visitOf.get(p.id) ?? []).filter((t) => !/^(주차:|휠체어를|유모차를)/.test(t.text)), // 주차는 따로, 대여는 "자세히"에 보여 준다
  ];
  // 모아 둔 실제 여행 코스에 나온 곳은 추천할 때 조금 앞세운다.
  const stops = await db.query<{ place_id: number }>("SELECT DISTINCT place_id FROM course_stops");
  const featured = new Set(stops.rows.map((s) => s.place_id));
  const barOf = new Map(bars.places.map((b) => [b.name, b.status]));
  const { rows } = await db.query<{ id: number; name: string; category: string | null; address: string; map_url: string | null; lat: number; lng: number }>(
    `SELECT id, name, category, address, map_url, latitude AS lat, longitude AS lng FROM places
      WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND address IS NOT NULL ORDER BY id`);
  const places = rows.filter((p) => !new RegExp(rules.exclude).test(p.name)).map((p) => ({
    id: p.id, name: p.name, address: p.address, lat: p.lat, lng: p.lng,
    zone: p.address.match(/[가-힣]+구(?=\s)/)?.[0] ?? "서울",
    mapUrl: p.map_url ?? `https://map.naver.com/p/search/${encodeURIComponent(p.name)}`,
    // 음식점과 카페는 이름이 아니라 종류로 나눈다.
    interests: rules.interests.filter((i) => p.category === "음식점" || p.category === "카페"
      ? i.category === p.category : new RegExp(i.match).test(p.name)).map((i) => i.label),
    meal: p.category === "음식점",
    kind: p.category === "음식점" || p.category === "카페" ? (p.category === "카페" ? "카페" : "식당")
      : new RegExp(rules.interests.find((i) => i.category === "음식점")?.match ?? "$^").test(p.name) ? "식당" : "볼거리",
    bar: barOf.get(p.name),
    parking: parkingOf.get(p.id),
    photo: photoOf.get(p.id),
    featured: featured.has(p.id),
    tips: tipsOf(p),
    needs: Object.fromEntries(cond.needs.map((n) => {
      const info = toInfo(access(n, p.id));
      const none = missingOf.get(p.id);
      if (info.status === "미확인" && none?.needs.has(n.id)) return [n.id, { status: "없음" as const, facts: [{ text: `${n.label} 없음`, url: none.url, checkedOn: tips!.missing.checkedOn }] }];
      const short = info.status === "미확인" ? "" : shortDetail(p.name, n, info.facts.map((f) => f.text), notes);
      return [n.id, short ? { ...info, short } : info];
    })),
  })).filter((p) => p.interests.length > 0);
  return markTypes(markSites(places, rules.siteKm, rules.sites), typeRules);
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
