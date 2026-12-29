import assert from "node:assert/strict";
import { test } from "node:test";
import { missingNeeds } from "./missing.ts";

const needs = [{ id: "nursing", feature: "수유실" }, { id: "step", feature: "접근로|출입통로" }];
const row = (feature: string, status: string, detail = "") => ({ feature, status, detail });

test("없음이라고 적힌 시설만 없음으로 본다", () => {
  assert.deepEqual(missingNeeds([row("영유아가족 / 수유실", "없음")], needs), ["nursing"]);
  assert.deepEqual(missingNeeds([], needs), []); // 조사하지 않은 것은 없음이 아니다
});

test("다른 칸이 있음이거나 설명이 따로 적혀 있으면 없음이라고 하지 않는다", () => {
  assert.deepEqual(missingNeeds([row("주 출입 접근로", "없음"), row("출입통로", "있음")], needs), []);
  assert.deepEqual(missingNeeds([row("주 출입 접근로", "없음", "접근 경로: 경사로 설치됨")], needs), []);
});
