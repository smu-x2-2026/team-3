import assert from "node:assert/strict";
import { test } from "node:test";
import { parseKtoPage } from "./kto-page.ts";

const row = (name: string, status: string, detail = "") =>
  `<tr><th><span class="ico"></span><span class="name">${name}</span></th><td><span class="st st_x">${status}</span></td><td>${detail}</td></tr>`;
const page = (x: string) => `<script>locationX = '${x}'; locationY = '126.97';</script>
  <div class="basic_info target"><h3>기본정보</h3><p>예시 가게는 조용한 디저트 카페이다. 문의 02-123-4567</p><ul>
  <li><em>주소</em> <span>서울특별시 중구 예시로 1 </span></li><li><em>문의</em> <span>02-123-4567</span></li>
  <li><em>홈페이지</em> <span>https://example.com</span></li></ul></div><!-- //기본 정보 -->
  <h4>지체장애 이용 정보</h4><table>${row("화장실", "있음", "<dl><dt>위치</dt><dd>1층 &amp; 2층, 문의 02-123-4567</dd></dl>")}
  ${row("엘리베이터", "없음")}${row("확인되지 않은 항목 2", "미조사")}</table>`;

test("장소 페이지에서 사실만 뽑고 전화번호와 소개 글은 뺀다", () => {
  const got = parseKtoPage(page("37.56"), "예시 가게");
  assert.deepEqual(got, {
    address: "서울특별시 중구 예시로 1", website: "https://example.com", latitude: 37.56, longitude: 126.97, cafe: true,
    facts: [
      { feature: "지체장애 / 화장실", status: "있음", detail: "위치: 1층 & 2층, 문의 (전화번호 뺌)" },
      { feature: "지체장애 / 엘리베이터", status: "없음", detail: "" },
    ],
  });
});

test("위치가 서울 밖이면 쓰지 않는다", () => {
  assert.equal(parseKtoPage(page("35.1")).latitude, null);
});
