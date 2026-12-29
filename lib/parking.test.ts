import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseKtoPage } from "../db/kto-page.ts";
import { parkingStatus, type ParkingNote } from "./parking.ts";

const page = (row: string) => parseKtoPage(`<h4>지체장애 이용 정보</h4><table>${row}</table>`).facts;
const row = (name: string, status: string, detail = "") => `<tr><th><span class="name">${name}</span></th><td><span class="st st_x">${status}</span></td><td>${detail}</td></tr>`;

test("주차여부 칸에 적힌 대로 있음과 없음을 나눈다", () => {
  assert.equal(parkingStatus(page(row("주차여부", "있음", "<dl><dt>주차 개수</dt><dd>2</dd></dl>"))), "있음");
  assert.equal(parkingStatus(page(row("엘리베이터", "있음") + row("주차여부", "없음"))), "없음");
});

test("조사하지 않았거나 칸이 없으면 미확인이다", () => {
  assert.equal(parkingStatus(page(row("확인되지 않은 항목 <b>7</b>", "미조사", "주차여부, 대중교통"))), undefined);
  assert.equal(parkingStatus(page(row("엘리베이터", "있음"))), undefined);
});

test("글을 직접 읽고 적은 것이 칸보다 먼저다", () => {
  const facts = page(row("주차여부", "없음"));
  const note = (status: ParkingNote["status"]) => ({ id: "예시", name: "예시", status, why: "예시" });
  assert.equal(parkingStatus(facts, note("있음")), "있음");
  assert.equal(parkingStatus(facts, note("미확인")), undefined);
});

test("저장한 자료는 있음과 없음뿐이고, 직접 읽은 것과 맞는다", () => {
  const read = (name: string) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
  const { places } = read("seoul/parking") as { places: Record<string, string> };
  assert.deepEqual([...new Set(Object.values(places))].sort(), ["없음", "있음"]);
  for (const n of read("parking-notes") as ParkingNote[]) assert.equal(places[n.id] ?? "미확인", n.status, n.name);
});
