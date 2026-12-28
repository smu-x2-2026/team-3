// "자세히"에 보일 시설 설명을 "손잡이 ○, 비상벨 ✕"처럼 줄인다. 원래 글에 적힌 것만 쓴다.
import { joinFacts } from "./brief.ts";

export type DetailNote = { name: string; need: string; match: string; short: string };

const ENTRY: [RegExp, string][] = [
  [/자동문|자동출입문/, "자동문 ○"], [/여닫이/, "여닫이문 ○"], [/미닫이/, "미닫이문 ○"], [/회전문/, "회전문 ○"], [/개방형?문/, "열린 문 ○"],
  [/경사로가? ?(있|설치|마다)|마다 경사로/, "경사로 ○"], [/점자블록/, "점자블록 ○"], [/도움벨/, "도움벨 ○"], [/지하철.{0,6}연결/, "지하철역 연결 ○"],
  [/평지|평탄|평평/, "평평한 길 ○"], [/간격이 ?넓|폭이? ?넓|통로가 ?넓|이동경로가 ?넓/, "넓은 통로 ○"],
];
const TOILET: [RegExp, string][] = [
  [/턱 없음|턱이 없어/, "턱 없음 ○"], [/손잡이/, "손잡이 ○"], [/비상벨 없음/, "비상벨 ✕"], [/비상벨(?! 없음)/, "비상벨 ○"], [/기저귀 ?교환대/, "기저귀 교환대 ○"],
];
const pick = (rules: [RegExp, string][], text: string) => rules.filter(([when]) => when.test(text)).map(([, say]) => say);

function rental(label: string, text: string): string {
  const parts = text.split(/, (?![^(]*\))/);
  const more = [
    text.match(/(?<![\d.])\d+대(?!\S)|(?<![\d.])\d+대(?=,)/)?.[0] ?? parts.find((p) => p.length <= 16 && !/문의|연락|[:/]|^신분증|^가능$/.test(p)),
    /신분증/.test(text) ? "신분증 필요" : "", /문의|연락/.test(text) ? "미리 문의" : "",
  ].filter(Boolean);
  return more.length ? `${label} ○ (${more.join(", ")})` : "";
}

// 적을 것이 없으면 빈 글이다. notes는 규칙으로 줄이면 뜻이 달라지는 곳에 적어 둔 짧은 말이다.
export function shortDetail(place: string, need: { id: string; label: string }, texts: string[], notes: DetailNote[] = []): string {
  const raw = texts.join(" / ");
  const note = notes.find((n) => n.name === place && n.need === need.id && raw.includes(n.match));
  const text = joinFacts(texts, false);
  if (need.id === "step" || need.id === "toilet") {
    const label = need.id === "step" ? "입구" : need.label;
    const floor = need.id === "toilet" ? text.match(/^(?:지하 ?)?\d+층(?=,|$)/)?.[0] : undefined;
    const said = note?.short ?? [...(floor ? [`${floor} ○`] : []), ...pick(need.id === "step" ? ENTRY : TOILET, text)].join(", ");
    return said && `${label}: ${said}`;
  }
  if (/대여$/.test(need.label)) return note ? `${need.label}: ${note.short}` : text && rental(need.label, text);
  return "";
}
