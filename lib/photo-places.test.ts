import assert from "node:assert/strict";
import { test } from "node:test";
import data from "../data/photo-places.json" with { type: "json" };
import { usablePlaces, type PhotoPlaces } from "./photo-places.ts";
import type { Place } from "./plan.ts";

const list = data as PhotoPlaces;
const place = (id: number, name: string): Place => ({ id, name, address: "", zone: "종로구", lat: 37.5, lng: 127, mapUrl: "", photo: "옛 사진", interests: [], needs: {} });

test("허락된 사진으로 바꾸고, 사진이 없는 식당은 사진 없이 남기고, 사진이 없는 볼거리는 뺀다", () => {
  const small: PhotoPlaces = { sourceUrl: "출처", kept: [{ name: "가", contentId: "1", url: "새 사진", license: "제3유형" }], added: [{ ...list.added[0]!, license: "제1유형", parking: "있음" }] };
  const [a, food, b, ...rest] = usablePlaces([place(1, "가"), place(2, "나"), { ...place(3, "다"), kind: "식당" }], small);
  assert.deepEqual([food!.name, food!.photo], ["다", undefined]);
  assert.deepEqual([a!.id, a!.photo, a!.photoWhole], [1, "새 사진", true]);
  assert.deepEqual([b!.name, b!.photoWhole, b!.parking], [list.added[0]!.name, false, { status: "있음", url: "출처" }]);
  assert.equal(rest.length, 0);
});

test("자료의 모든 장소에 허락 유형과 사진이 있고, 근거가 없는 시설은 미확인이다", () => {
  const all = [...list.kept, ...list.added];
  assert.equal(all.length, 754);
  assert.equal(new Set(all.map((p) => p.contentId)).size, all.length);
  assert.equal(new Set(all.map((p) => p.name)).size, all.length);
  for (const p of all) {
    assert.match(p.license, /^제[13]유형$/, p.name);
    assert.match(p.url, /^https:\/\/tong\.visitkorea\.or\.kr\//, p.name);
  }
  for (const p of list.added) {
    assert.equal(Object.keys(p.needs).length, 6, p.name);
    for (const n of Object.values(p.needs)) {
      assert.equal(n.status === "미확인", n.facts.length === 0, p.name);
      if (n.short) assert.ok(n.short.length <= 48 && /[○✕]/.test(n.short), n.short);
    }
  }
});
