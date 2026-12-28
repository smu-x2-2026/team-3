// 열린관광 모두의 여행 장소 페이지에서 사실만 뽑는다. 소개 글, 사진, 전화번호는 가져오지 않는다.
export type KtoPage = {
  address: string | null;
  website: string | null;
  latitude: number | null;
  longitude: number | null;
  cafe: boolean;
  facts: { feature: string; status: string; detail: string }[];
};

const PHONE = /(?<!\d)(?:0\d{1,2}[-.) ]?\d{3,4}[-. ]?\d{4}|1[568]\d{2}[-. ]\d{4})(?:[~/]\d+)*/g;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export const plain = (html: string) =>
  html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) =>
      dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ENTITIES[name] ?? all)
    .replace(/[\uFEFF\u200B]/g, "").replace(/\s+/g, " ").trim().replace(PHONE, "(전화번호 뺌)");

export function parseKtoPage(html: string, name = ""): KtoPage {
  const basic = html.match(/<div class="basic_info[\s\S]*?<!-- \/\/기본 정보 -->/)?.[0] ?? "";
  const field = (label: string) =>
    plain(basic.match(new RegExp(`<em>${label}</em>\\s*<span>([\\s\\S]*?)</span>`))?.[1] ?? "") || null;
  const coord = (key: string) => {
    const n = Number(html.match(new RegExp(`${key}\\s*=\\s*'([\\d.]+)'`))?.[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const latitude = coord("locationX");
  const longitude = coord("locationY");
  const inSeoul = latitude !== null && longitude !== null &&
    latitude > 37.4 && latitude < 37.72 && longitude > 126.75 && longitude < 127.2;

  const facts: KtoPage["facts"] = [];
  for (const panel of html.matchAll(/<h4>([^<]+?) 이용 정보<\/h4>([\s\S]*?)<\/table>/g)) {
    for (const row of panel[2]!.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
      const item = plain(row[1]!.match(/<span class="name">([\s\S]*?)<\/span>/)?.[1] ?? "");
      const status = plain(row[1]!.match(/<span class="st [^"]*">([\s\S]*?)<\/span>/)?.[1] ?? "");
      if (!item || !["있음", "없음"].includes(status)) continue;
      const detail = [...row[1]!.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)]
        .map((d) => `${plain(d[1]!)}: ${plain(d[2]!)}`).join(" / ");
      facts.push({ feature: `${plain(panel[1]!)} / ${item}`, status, detail });
    }
  }

  // 카페인지 음식점인지만 알아내고, 소개 글은 저장하지 않는다.
  const intro = plain(basic.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? "").split(/(?<=다)\./)[0]!;
  const CAFE = /카페|커피|디저트|베이커리|제과|빵집|찻집|전통차|로스터|티하우스/;
  const MEAL = /횟집|식당|갈비|국수|냉면|찌개|숯불|족발|한우/;
  const website = field("홈페이지")?.match(/https?:\/\/[^\s"'<>]+/)?.[0] ?? null;
  return {
    address: field("주소"), website, facts,
    latitude: inSeoul ? latitude : null, longitude: inSeoul ? longitude : null,
    cafe: CAFE.test(name) || (CAFE.test(intro) && !MEAL.test(name)),
  };
}
