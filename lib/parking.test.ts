import assert from "node:assert/strict";
import { test } from "node:test";
import { parkingText } from "./parking.ts";

test("주차 위치와 개수를 한 줄로 줄인다", () => {
  assert.equal(parkingText("주차 위치: 지하2 / 주차 개수: 3"), "지하2, 3면");
  assert.equal(parkingText("주차 위치지상에 있음주차 개수1"), "지상, 1면");
  assert.equal(parkingText("주차 위치공영주차장 1-2주차 개수3"), "공영주차장 1-2, 3면");
  assert.equal(parkingText("주차 위치장애인전용 주차구역 있음지하2층 , 지하3층주차 개수30"), "장애인전용 주차구역, 지하2층, 지하3층, 30면");
  assert.equal(parkingText("주차 위치: 장애인표지판 / 주차 개수: 2"), "2면");
  assert.equal(parkingText("주차 위치: 도서관 건물 내 주차장 있음.주변 휠체어 이용자 등이 이용할 수 있는 여유공간 있음 / 주차 개수: 1"), "도서관 건물 내 주차장, 1면");
});

test("적혀 있지 않으면 빈 글이고, 없다는 말은 남긴다", () => {
  assert.equal(parkingText(null), "");
  assert.equal(parkingText("공식 상세표의 상태 항목"), "");
  assert.match(parkingText("주차 위치장애인 전용 주차구역 없음.연락방문할 시, 출입구와 가까운 배드민턴장 주차 가능."), /^장애인 전용 주차구역 없음/);
});
