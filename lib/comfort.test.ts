import assert from "node:assert/strict";
import { test } from "node:test";
import { BASIC, nextZoom, readComfort } from "./comfort.ts";
import { placeSpeech, planSpeech, spokenKm } from "./speech.ts";
import type { Place } from "./plan.ts";

test("저장된 설정이 없거나 깨졌으면 기본값을 쓴다", () => {
  for (const saved of [null, "", "{", "null", "[]", '{"zoom":99,"voice":"네","dark":1}']) assert.deepEqual(readComfort(saved), BASIC);
  assert.deepEqual(readComfort('{"zoom":1.3,"voice":true,"dark":true}'), { zoom: 1.3, voice: true, dark: true });
});

test("글자 크기는 정한 단계 안에서만 바뀐다", () => {
  assert.equal(nextZoom(1, 1), 1.15);
  assert.equal(nextZoom(1.5, 1), 1.5);
  assert.equal(nextZoom(0.9, -1), 0.9);
});

const needs = [{ id: "lift", label: "엘리베이터" }, { id: "nursing", label: "수유실" }, { id: "step", label: "입구 턱 없음" }];
const place = (name: string): Place => ({
  id: 1, name, address: "", zone: "종로구", lat: 0, lng: 0, mapUrl: "", interests: [],
  needs: { lift: { status: "확인됨", facts: [] }, nursing: { status: "미확인", facts: [] }, step: { status: "주의", facts: [] } },
  tips: [{ text: "엘리베이터 ○ 계단 ✕", url: "", checkedOn: "" }],
});

test("확인되지 않은 시설을 있다고 읽지 않고, 기호는 말로 바꿔 읽는다", () => {
  const said = placeSpeech(place("예시 박물관"), 1, { needs, chosen: ["nursing"], car: true }).join(" ");
  assert.match(said, /확인된 시설, 엘리베이터\./);
  assert.match(said, /조건 확인이 필요한 시설, 입구 턱 없음\./);
  assert.match(said, /미확인, 수유실\./);
  assert.match(said, /주차장, 미확인\./);
  assert.match(said, /엘리베이터 있음 계단 없음/);
  assert.doesNotMatch(said, /[○✕]/);
});

test("코스를 순서대로 읽고 다음 장소까지 거리를 알려 준다", () => {
  const said = planSpeech("종로를 둘러보는", [{ index: 0, zone: "종로구", places: [place("가"), place("나")], km: [0.62] }], { needs, chosen: [], car: false });
  assert.equal(said[0], "종로를 둘러보는 코스.");
  assert.equal(said.filter((s) => s.startsWith("다음 장소까지")).length, 1);
  assert.ok(said.indexOf("1번째, 가.") < said.indexOf("2번째, 나."));
  assert.equal(spokenKm(1.24), "약 1.2킬로미터");
});
