import assert from "node:assert/strict";
import { test } from "node:test";
import picked from "../data/place-tips.json" with { type: "json" };
import { shortTip } from "../lib/brief.ts";
import visit from "../data/seoul/visit_tips.json" with { type: "json" };
import written from "../data/short-tips.json" with { type: "json" };
import { speak, visitTips } from "./visit-tips.ts";

const page = (fields: Record<string, string>, rows = "") =>
  `<div class="basic_info">${Object.entries(fields).map(([k, v]) => `<em>${k}</em> <span>${v}</span>`).join("")}<!-- //기본 정보 -->${rows}`;

test("요금, 쉬는 날, 입장 마감을 짧은 문장으로 바꾼다", () => {
  assert.deepEqual(visitTips(page({ 이용요금: "무료", 휴무일: "매주 월요일 / 1월 1일", 이용시간: "10:00~18:00 (입장 마감 17:00)" })),
    ["입장료가 없어요.", "쉬는 날: 매주 월요일 / 1월 1일", "입장은 17:00까지예요. (운영 10:00~18:00)"]);
  assert.deepEqual(visitTips(page({ 이용요금: "- 일반 5,000원<br>- 학생 4,000원", 휴무일: "점포 별로 상이함" })),
    ["어른 입장료는 5,000원이에요.", "가게마다 쉬는 날이 달라요."]);
  assert.deepEqual(visitTips(page({ 휴무일: "연중무휴" }, '<tr><span class="name">기타상세</span> 있음 <p>놀이터 있음</p></tr>')),
    ["놀이터 있어요.", "쉬는 날 없이 열어요."]);
});

test("적혀 있지 않거나 알 수 없는 것은 만들지 않는다", () => {
  assert.deepEqual(visitTips(page({})), []);
  assert.deepEqual(visitTips(page({ 이용요금: "전시별로 상이함", 휴무일: "※ 자세한 사항은 전화문의 요망" })), []);
});

test("메모를 말하듯이 바꾼다", () => {
  assert.equal(speak("의자식 테이블 있음"), "의자식 테이블 있어요.");
  assert.equal(speak("기저귀교환대 있음(수유실 내부)"), "기저귀교환대 있어요 (수유실 내부)");
  assert.equal(speak("영유아거치대 있음기저귀교환대 있음"), "영유아거치대, 기저귀교환대 있어요.");
  assert.equal(speak("동쪽 순환로를 이용하면 휠체어 이용이 편리함"), "동쪽 순환로를 이용하면 휠체어 이용이 편리해요.");
  assert.equal(speak("요일별로 상이"), null);
});

test("고른 꿀팁에는 모두 출처와 확인한 날짜가 있고 짧다", () => {
  for (const t of picked) {
    assert.match(t.url, /^https:\/\//);
    assert.match(t.checkedOn, /^\d{4}-\d{2}-\d{2}$/);
    for (const text of t.tips) assert.ok(text.length <= 80, text);
    assert.equal(t.short.length, t.tips.length);
    for (const [i, text] of t.short.entries()) {
      assert.ok(text.length <= 40, text);
      assert.equal(/후기/.test(text), /후기/.test(t.tips[i]!), text); // 후기는 짧게 적어도 후기라고 밝힌다
    }
  }
});

test("화면에 보이는 이용 정보는 모두 짧다", () => {
  const shown = Object.values(visit.places).flat().filter((t) => !/^(주차:|휠체어를|유모차를)/.test(t)).map((t) => shortTip(t, written));
  for (const text of shown) {
    assert.doesNotMatch(text, /요\.|요 ?\(/, text);
    assert.ok(text.length <= 40, text);
  }
});
