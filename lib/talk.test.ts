import assert from "node:assert/strict";
import { test } from "node:test";
import lines from "../data/mascot-lines.json" with { type: "json" };
import { fill } from "./talk.ts";

test("온수달의 말에서 빈자리를 모두 채운다", () => {
  assert.equal(fill("{label}, 기억할게요!", { label: "수유실" }), "수유실, 기억할게요!");
  for (const text of [lines.on, lines.off, lines.found, lines.few, lines.none, lines.loading]) {
    const said = fill(text, { label: "수유실", count: 0 });
    assert.ok(!/[{}]/.test(said), said);
  }
});

test("세 단계마다 온수달이 물어볼 말이 있다", () => {
  assert.equal(lines.steps.length, 3);
  for (const s of lines.steps) assert.ok(s.lead && s.question);
});
