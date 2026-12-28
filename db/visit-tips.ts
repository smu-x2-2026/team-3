// 장소 페이지에 적힌 이용 정보를 짧은 꿀팁 문장으로 바꾼다. 적혀 있지 않은 것은 만들지 않는다.
import { parseKtoPage, plain } from "./kto-page.ts";

const DIFFERS = /상이|다름|따라|별도/;
const ASK = /문의|홈페이지|참조|\(전화번호 뺌\)/;
const TIME = String.raw`\d{1,2}:\d{2}`;

// "기저귀교환대 있음(수유실)" 같은 메모를 말하듯이 바꾼다.
const ENDINGS: [RegExp, string][] = [
  [/불가(능함)?$/, "불가능해요"], [/가야 ?함$/, "가야 해요"], [/어려움$/, "어려워요"], [/편임$/, "편이에요"],
  [/(설치|배치|비치|구비|신축)(됨|되었음)?$/, "$1돼 있어요"], [/(편리|용이|가능|제공|운영|이용)함?$/, "$1해요"], [/완료$/, "완료됐어요"],
];
export function speak(memo: string): string | null {
  const text = memo.replace(/_.*$/, "").replace(/화잘실/g, "화장실").replace(/귀저기/g, "기저귀").replace(/ ?있음\.?(?=[가-힣])/g, " 있음, ").replace(/ ?있음/g, " 있어요").replace(/ ?없음/g, " 없어요")
    .replace(/있어요(?=[, ]+[가-힣].*있어요)/g, "").replace(/ ,/g, ",").replace(/요\(/g, "요 (").replace(/\s+/g, " ").replace(/[\s.]+$/, "");
  if (text.length < 5 || /상이/.test(text)) return null;
  if (/(요|요 ?\([^)]*\)|니다)$/.test(text)) return text + (text.endsWith(")") ? "" : ".");
  const ending = ENDINGS.find(([from]) => from.test(text));
  return (ending ? text.replace(ending[0], ending[1]) : `${text} 있어요`) + ".";
}

export function visitTips(html: string): string[] {
  const basic = html.match(/<div class="basic_info[\s\S]*?<!-- \/\/기본 정보 -->/)?.[0] ?? "";
  const field = (label: string) =>
    plain((basic.match(new RegExp(`<em>${label}</em>\\s*<span>([\\s\\S]*?)</span>`))?.[1] ?? "").replace(/<br\s*\/?>/g, " | "));
  const tips: string[] = [];

  const fee = field("이용요금");
  const adult = fee.match(/(?:일반|성인|대인|어른)[^\d|]{0,12}([\d,]+원)/)?.[1];
  const free = fee.match(/무료\s*:\s*([^|※]{2,60})/)?.[1]?.trim();
  if (/^무료( |$)/.test(fee)) tips.push(fee === "무료" ? "입장료가 없어요." : "기본 입장은 무료지만, 돈을 받는 전시나 체험도 있어요.");
  else if (adult) tips.push(`어른 입장료는 ${adult}이에요.${free ? ` 무료 대상: ${free}` : ""}`);

  const closed = field("휴무일");
  const firstClosed = closed.split("|")[0]!.replace(/\(.*$/, "").replace(/정기 ?휴무|휴무|휴관/g, "").trim();
  if (/^연중무휴/.test(closed)) tips.push(closed === "연중무휴" ? "쉬는 날 없이 열어요." : "쉬는 날은 따로 없지만, 일부는 쉬거나 멈출 수 있어요.");
  else if (/(점포|매장|업체).*(상이|다름)/.test(closed)) tips.push("가게마다 쉬는 날이 달라요.");
  else if (/^(매주|매월|매달|설|1월|월요일|일요일|공휴일)/.test(firstClosed) && firstClosed.length <= 40 && !ASK.test(firstClosed))
    tips.push(`쉬는 날: ${firstClosed}${/(공휴일|겹칠).*(개방|개관|정상)/.test(closed) ? " (공휴일과 겹치면 열기도 해요)" : ""}`);

  const hours = field("이용시간") || field("영업시간");
  const simple = hours.match(new RegExp(`^(${TIME}) ?~ ?(${TIME})(?: ?\\(입장 ?마감 ?(${TIME})\\))?$`));
  if (/^상시 개방/.test(hours)) tips.push("시간 제한 없이 열려 있어요.");
  else if (simple) tips.push(simple[3] ? `입장은 ${simple[3]}까지예요. (운영 ${simple[1]}~${simple[2]})` : `운영시간: ${simple[1]}~${simple[2]}`);
  else if (new RegExp(TIME).test(hours) && !DIFFERS.test(hours)) tips.push("계절이나 요일마다 여는 시간이 달라요.");

  const facts = new Map(parseKtoPage(html).facts.filter((f) => f.status === "있음").map((f) => [f.feature, f.detail]));
  const part = (feature: string, label: string) =>
    facts.get(feature)?.split(" / ").find((d) => d.startsWith(`${label}:`))?.slice(label.length + 1).replace(/^[\s,.]+/, "").trim() ?? "";
  const lend = (what: string, feature: string, place: string, count: string) => {
    const [where, n] = [part(feature, place), part(feature, count)];
    if (where.length > 45 || ASK.test(where) || (!where && !/^\d+$/.test(n))) return;
    tips.push(`${what} 빌릴 수 있어요: ${[where, /^\d+$/.test(n) ? `${n}대` : ""].filter(Boolean).join(", ")}`);
  };
  lend("휠체어를", "고령자 / 휠체어 대여", "휠체어 대여 위치", "휠체어 대수");
  lend("유모차를", "영유아가족 / 유모차 대여", "유모차 대여 장소", "유모차 대수");

  // "기타 상세"는 제목 없이 글만 있어서 따로 읽는다.
  for (const row of html.matchAll(/<span class="name">\s*기타 ?상세\s*<\/span>([\s\S]*?)<\/tr>/g)) {
    const text = plain(row[1]!).replace(/^있음\s*/, "").replace(/^[-_:.\s]+/, "").trim();
    if (text.length < 4 || text.length > 60 || ASK.test(text) || /^없음/.test(text)) continue;
    const said = speak(text);
    if (said) tips.push(said);
  }

  const ride = part("지체장애 / 대중교통", "대중교통 경로");
  const station = ride.match(/^(?:지하철 )?((?:\d호선 |[가-힣]+선 )?[가-힣\d()]+역) ?(\d+ ?번 ?출구)[^,]{0,8}\(도보 ?약? ?(\d+) ?분\)/);
  if (station) tips.push(`${station[1]} ${station[2]!.replace(/ /g, "").replace("번", "번 ")}에서 걸어서 약 ${station[3]}분이에요.`);

  const [spot, spaces] = [part("지체장애 / 주차여부", "주차 위치").replace(/장애인 ?(전)?용 ?주차(구역|장)? ?있음/, "").replace(/(주차장)에$/, "$1").trim(), part("지체장애 / 주차여부", "주차 개수")];
  if (spot && spot.length <= 40 && !ASK.test(spot)) tips.push(`주차: ${spot}${/^\d+$/.test(spaces) ? `, ${spaces}면` : ""}`);
  // 누구나 짐작할 만한 말은 뒤로 보낸다.
  const plainTip = /^(쉬는 날 없이|시간 제한 없이|계절이나|가게마다)/;
  return [...new Set(tips)].sort((a, b) => Number(plainTip.test(a)) - Number(plainTip.test(b)));
}
