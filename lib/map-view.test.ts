import assert from "node:assert/strict";
import { test } from "node:test";
import { fitView, spread, tilesIn, toScreen, toWorld, zoomAt } from "./map-view.ts";

const size = { w: 320, h: 440 };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("서울시청은 12단계 지도에서 (3492, 1586) 조각에 있다", () => {
  const p = toWorld(126.978, 37.5665);
  assert.deepEqual([Math.floor((p.x / 256) * 2 ** 12), Math.floor((p.y / 256) * 2 ** 12)], [3492, 1586]);
});

test("모든 장소가 화면의 여백 안에 들어온다", () => {
  const points = [toWorld(126.9, 37.5), toWorld(127.1, 37.6), toWorld(127.0, 37.52)];
  const v = fitView(points, size, { w: 50, h: 60 }, 5, 15);
  for (const p of points.map((q) => toScreen(q, v, size))) {
    assert.ok(p.x >= 50 - 1e-6 && p.x <= 270 + 1e-6 && p.y >= 60 - 1e-6 && p.y <= 380 + 1e-6);
  }
  assert.equal(fitView(points.slice(0, 1), size, { w: 50, h: 60 }, 5, 15).z, 15);
});

test("확대해도 가리킨 곳은 그대로 있다", () => {
  const v = { ...toWorld(127, 37.55), z: 12 }, place = toWorld(127.02, 37.56);
  const before = toScreen(place, v, size), after = toScreen(place, zoomAt(v, 14, before, size), size);
  near(before.x, after.x); near(before.y, after.y);
});

test("지도 조각은 화면을 빈틈없이 덮고, 보이는 것만 고른다", () => {
  const tiles = tilesIn({ ...toWorld(127, 37.55), z: 12.3 }, size, 12);
  assert.ok(Math.min(...tiles.map((t) => t.left)) <= 0 && Math.min(...tiles.map((t) => t.top)) <= 0);
  assert.ok(Math.max(...tiles.map((t) => t.left + t.side)) >= size.w && Math.max(...tiles.map((t) => t.top + t.side)) >= size.h);
  assert.ok(tiles.every((t) => t.left < size.w && t.left + t.side > 0 && t.top < size.h && t.top + t.side > 0));
});

test("같은 자리에 있는 번호도 서로 떨어진다", () => {
  const [a, b] = spread([{ x: 100, y: 100 }, { x: 100, y: 100 }], 36);
  assert.ok(Math.hypot(a!.x - b!.x, a!.y - b!.y) > 35);
});
