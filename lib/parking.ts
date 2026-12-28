// 장소 자료에 적힌 주차 정보를 한 줄로 줄인다. 적혀 있지 않은 것은 만들지 않는다.
const NOISE = [
  /주변 휠체어 이용자 등이 이용할 수 있는 여유 ?공간 있음/g, /[가-힣]+까지의 거리 ?: ?(?:바로 앞|약? ?\d+m)?/g,
  /공식 상세표의 상태 항목/g, /\(전화번호 뺌\)/g, /(?:장애인 ?|안내 ?)표지판/g,
];
const MAX = 45;

export function parkingText(detail: string | null): string {
  const [place = "", count = ""] = (detail ?? "").split(/ ?\/? ?주차 개수:? ?/);
  const cleaned = NOISE.reduce((t, noise) => t.replace(noise, " / "), place.replace(/^주차 위치:? ?/, ""));
  const parts = cleaned.replace(/_.*$/, "").replace(/(있음|이용 가능)(?=[가-힣])/g, "$1 / ").split(/ \/ |\.(?=\s*[가-힣]|\s*$)/).map((p) => p.replace(/^[\s,.:]+|[\s,.:]+$/g, "")
    .replace(/(?<!되어)(?:에)? ?있음$/, "").replace(/ ?있음(?= ?,)/g, "").replace(/\s*,\s*/g, ", ").replace(/(층|주차장|지상|지하|근처)에$/, "$1").replace(/\s+/g, " ").trim()).filter((p) => p.length > 1);
  let where = "";
  for (const p of new Set(parts)) if ((where + p).length <= MAX) where += (where ? ", " : "") + p;
  const spaces = count.match(/^\d+(?=\s|$)/)?.[0];
  return [where, spaces && spaces !== "0" ? `${spaces}면` : ""].filter(Boolean).join(", ");
}
