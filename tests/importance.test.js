import test from "node:test";
import assert from "node:assert/strict";
import { describeImportance, normalizeImportance } from "../src/data/importance.js";
import { reduceTodos } from "../src/data/todoReducer.js";

test("importance boundaries distinguish zero from an unset value", () => {
  for (const [score, level, text] of [
    [null, "normal", "일반"],
    [0, "low", "낮음 (0)"],
    [33, "low", "낮음 (33)"],
    [34, "medium", "보통 (34)"],
    [66, "medium", "보통 (66)"],
    [67, "high", "높음 (67)"],
    [100, "high", "높음 (100)"],
  ]) {
    assert.equal(normalizeImportance(score), score);
    assert.deepEqual(describeImportance(score), { level, text });
  }
  for (const invalid of [undefined, -1, 101, 33.5, "50", NaN]) {
    assert.equal(normalizeImportance(invalid), null);
  }
});

test("importance updates the shared todo without altering legacy fields or order", () => {
  const legacy = { id: "old", priority: 85, date: "2026-12-05", parts: [{ minutes: 30 }], isCompleted: true };
  const added = reduceTodos([legacy], { type: "ADD", payload: { id: "new", importance: 0 } });
  assert.strictEqual(added[0], legacy);
  assert.equal(added[1].importance, 0);
  assert.equal(reduceTodos([], { type: "ADD", payload: { id: "default" } })[0].importance, null);
  const changed = reduceTodos(added, { type: "SET_IMPORTANCE", id: "old", value: 100 });
  assert.deepEqual(JSON.parse(JSON.stringify(changed))[0], { ...legacy, importance: 100 });
  const cleared = reduceTodos(changed, { type: "SET_IMPORTANCE", id: "old", value: null });
  assert.deepEqual(cleared[0], { ...legacy, importance: null });
  assert.strictEqual(cleared[1], added[1]);
});
