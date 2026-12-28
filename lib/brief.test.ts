import assert from "node:assert/strict";
import { test } from "node:test";
import { joinFacts, shortTip } from "./brief.ts";

test("꿀팁을 ○와 짧은 말로 줄이고, 안 된다는 말에는 ○를 붙이지 않는다", () => {
  assert.equal(shortTip("입식 테이블 있어요."), "입식 테이블 ○");
  assert.equal(shortTip("기저귀교환대 있어요 (수유실 내부)"), "기저귀교환대 ○ (수유실 내부)");
  assert.equal(shortTip("쉬는 날 없이 열어요."), "쉬는 날 ✕");
  assert.equal(shortTip("쉬는 날: 매주 월요일 / 1월 1일 (공휴일과 겹치면 열기도 해요)"), "쉬는 날: 월요일, 1월 1일");
  assert.equal(shortTip("입장은 17:00까지예요. (운영 10:00~18:00)"), "입장 마감 17:00");
  assert.equal(shortTip("어른 입장료는 5,000원이에요. 무료 대상: 36개월 미만"), "입장료 5,000원 (무료 대상 있음)");
  assert.equal(shortTip("입장료가 없어요."), "무료 입장 ○");
  assert.equal(shortTip("3호선 압구정역 3번 출구에서 걸어서 약 9분이에요."), "압구정역 3번 출구에서 9분");
  assert.doesNotMatch(shortTip("동상 앞 휠체어 진입 불가(계단) 있어요."), /○/);
  assert.equal(shortTip("긴 문장이에요.", { "긴 문장이에요.": "짧은 말 ○" }), "짧은 말 ○");
});

test("같은 말은 한 번만 적고, 주의할 내용은 남긴다", () => {
  assert.equal(joinFacts(["주 출입 접근로: 턱이 없어 휠체어 접근가능", "출입통로: 자동문, 여닫이문, 출입구 턱이 없음"], true), "자동문, 여닫이문");
  assert.equal(joinFacts(["주 출입 접근로: 출입구까지 단차가 없어 휠체어 접근 가능함(흙,돌구간 있음)"], true), "흙, 돌구간 있음");
  assert.equal(joinFacts(["주 출입 접근로: 테라스 좌석의 경우, 출입구까지 턱이 없어 휠체어 접근 가능함(단, 정문은 계단임)"], true), "테라스 좌석의 경우 출입구까지 턱이 없어 휠체어 접근 가능함(단, 정문은 계단임)");
  assert.equal(joinFacts(["주 출입 접근로: 주출입구는 계단이 많고 경사로가 없으나 무단차로 접근 가능한 보조출입구가 있음 경사로가 없으나 무단차로 접근 가능한 보조출입구가 있음"], true),
    "주출입구는 계단이 많고 경사로가 없으나 무단차로 접근 가능한 보조출입구가 있음");
  assert.equal(joinFacts(["주 출입 접근로: 정문 계단(도움벨 있음), 턱이 없어 휠체어 접근가능(후문)"], true), "정문 계단(도움벨 있음), 후문은 턱 없음");
  assert.equal(joinFacts(["주 출입 접근로: 주출입구는 단차가 있으나 보조출입구는 턱이 없어 접근 가능함"], true), "주출입구는 단차가 있으나 보조출입구는 턱이 없어 접근 가능함");
  assert.equal(joinFacts(["장애인 화장실: 화장실 단차: 턱이 없이 휠체어 접근가능 / 대변기 손잡이: 대변기 L형 손잡이, 대변기 회전형 손잡이 / 비상벨 위치: 있음"], false), "턱 없음, L형 손잡이, 회전형 손잡이, 비상벨 있음");
  assert.equal(joinFacts(["유모차 대여: 안내데스크유모차 대수5"], false), "안내데스크, 5대");
  assert.equal(joinFacts(["화장실 있음"], false), "");
  assert.equal(joinFacts(["엘리베이터: 1층 로비", "엘리베이터: 1층 로비"], false), "1층 로비");
});
