import assert from "node:assert/strict";
import { test } from "node:test";
import { shortDetail } from "./detail.ts";

const step = { id: "step", label: "입구 턱 없음" }, toilet = { id: "toilet", label: "장애인 화장실" }, wheel = { id: "wheelchairRental", label: "휠체어 대여" };

test("시설 설명을 ○와 ✕로 줄인다", () => {
  assert.equal(shortDetail("가", step, ["출입통로: 자동문, 여닫이문, 출입구 턱이 없음"]), "입구: 자동문 ○, 여닫이문 ○");
  assert.equal(shortDetail("가", toilet, ["장애인 화장실: 1층 / 화장실 단차: 턱이 없이 휠체어 접근가능 / 대변기 손잡이: 대변기 L형 손잡이 / 비상벨 위치: 없음"]), "장애인 화장실: 1층 ○, 턱 없음 ○, 손잡이 ○, 비상벨 ✕");
  assert.equal(shortDetail("가", wheel, ["휠체어 대여: 안내데스크휠체어 대수3"]), "휠체어 대여 ○ (3대)");
  assert.equal(shortDetail("가", wheel, ["휠체어 대여: 관리사무실"]), "휠체어 대여 ○ (관리사무실)");
  assert.equal(shortDetail("가", step, ["주 출입 접근로: 턱이 없어 휠체어 접근가능"]), "");
});

test("따로 적은 짧은 말은 원래 글에 그 말이 있을 때만 쓴다", () => {
  const notes = [{ name: "가", need: "step", match: "정문 계단", short: "정문 ✕ (계단), 후문 ○" }];
  assert.equal(shortDetail("가", step, ["접근로: 정문 계단, 후문 이용"], notes), "입구: 정문 ✕ (계단), 후문 ○");
  assert.equal(shortDetail("가", step, ["출입통로: 자동문"], notes), "입구: 자동문 ○");
});
