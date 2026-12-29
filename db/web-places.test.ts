import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { makeWebPlaces, WEB_PLACES } from "./web-places.ts";

test("웹이 읽는 장소 파일이 원래 자료와 같다. 다르면 npm run places로 다시 만든다", async () => {
  const saved = JSON.parse(await readFile(WEB_PLACES, "utf8"));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(await makeWebPlaces())));
});
