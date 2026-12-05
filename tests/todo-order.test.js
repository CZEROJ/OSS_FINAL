import test from "node:test";
import assert from "node:assert/strict";
import { sortTodoRows } from "../src/data/todoOrder.js";
import { reduceTodos } from "../src/data/todoReducer.js";
import { restoreLegacyWeekOrder, scheduledDates, weekTasks } from "../src/data/weekTasks.js";

const today = "2026-12-05";
const tomorrow = "2026-12-06";
const ids = todos => todos.map(todo => todo.id);
const withoutRank = todo => {
  const original = { ...todo };
  delete original.manualOrder;
  return original;
};
const sort = (todos, mode) => ids(sortTodoRows(todos, mode, { date: todo => scheduledDates(todo)[0] }));

test("automatic modes put completed tasks last and use registration time for tied scores and dates", () => {
  const todos = [
    { id: "first", importance: 0, date: today, createdAt: "2026-12-01", manualOrder: 3 },
    { id: "later", importance: 0, date: today, createdAt: "2026-12-03", manualOrder: 0 },
    { id: "plain", importance: null, date: today, createdAt: "2026-12-04", manualOrder: 1 },
    { id: "undated", importance: 85, date: null, createdAt: "2026-12-04", manualOrder: 2 },
    { id: "done", importance: 100, date: "2026-12-01", isCompleted: true, manualOrder: 4 },
  ];
  assert.deepEqual(sort(todos, "importance"), ["undated", "first", "later", "plain", "done"]);
  assert.deepEqual(sort(todos, "date"), ["first", "later", "plain", "undated", "done"]);
  assert.deepEqual(sort(todos, "manual"), ["later", "plain", "undated", "first", "done"]);
});

test("automatic sort uses the other criterion before falling back to registration time", () => {
  const todos = [
    { id: "undated-first", date: null, importance: 60, createdAt: "2026-12-01" },
    { id: "late-first", date: tomorrow, importance: 60, createdAt: "2026-12-02" },
    { id: "early-later", date: today, importance: 60, createdAt: "2026-12-03" },
    { id: "early-first", date: today, importance: 60, createdAt: "2026-12-01" },
    { id: "early-normal", date: today, importance: null, createdAt: "2026-12-01" },
    { id: "early-zero", date: today, importance: 0, createdAt: "2026-12-04" },
    { id: "early-high", date: today, importance: 90, createdAt: "2026-12-04" },
    { id: "undated-high", date: null, importance: 100, createdAt: "2026-12-04" },
    { id: "done", date: today, importance: 100, isCompleted: true },
  ];
  assert.deepEqual(sort(todos, "importance"), ["undated-high", "early-high", "early-first", "early-later",
    "late-first", "undated-first", "early-zero", "early-normal", "done"]);
  assert.deepEqual(sort(todos, "date"), ["early-high", "early-first", "early-later", "early-zero",
    "early-normal", "late-first", "undated-high", "undated-first", "done"]);
});

test("reordering a day only fills its pending slots, preserves hidden rows and completes reversibly", () => {
  const todos = [
    { id: "first", date: today, importance: 0 },
    { id: "hidden", date: tomorrow },
    { id: "last", date: today, importance: 85 },
    { id: "done", date: today, isCompleted: true },
    { id: "hidden-2", date: null },
  ];
  const shuffle = { type: "REORDER_TODOS", id: "last", target: "first", ids: ids(todos), day: today };
  assert.strictEqual(reduceTodos(todos, { ...shuffle, target: "hidden" }), todos);
  assert.strictEqual(reduceTodos(todos, { ...shuffle, target: "done" }), todos);
  const reordered = reduceTodos(todos, shuffle);
  assert.deepEqual(ids(reordered), ids(todos));
  assert.deepEqual(sort(reordered, "manual"), ["last", "hidden", "first", "hidden-2", "done"]);
  assert.deepEqual(ids(weekTasks(reordered, today)), ["last", "first", "done"]);
  const roundTrip = JSON.parse(JSON.stringify(reordered));
  assert.deepEqual(roundTrip.map(withoutRank), todos);
  const completed = reduceTodos(roundTrip, { type: "TOGGLE", payload: "last" });
  assert.deepEqual(sort(completed, "manual"), ["hidden", "first", "hidden-2", "last", "done"]);
  const reopened = reduceTodos(completed, { type: "TOGGLE", payload: "last" });
  const added = reduceTodos(reopened, { type: "ADD", payload: { id: "new" } });
  assert.deepEqual(sort(added, "manual"), ["last", "hidden", "first", "hidden-2", "new", "done"]);
});

test("legacy day ranks initialize manual order without discarding saved fields", () => {
  const legacy = [
    { id: "a", date: today, weekOrder: { [today]: 1 } },
    { id: "other", date: tomorrow },
    { id: "b", date: today, weekOrder: { [today]: 0 } },
  ];
  const migrated = restoreLegacyWeekOrder(legacy);
  assert.deepEqual(ids(weekTasks(migrated, today)), ["b", "a"]);
  assert.deepEqual(sort(migrated, "manual"), ["b", "other", "a"]);
  assert.deepEqual(migrated.map(withoutRank), legacy);
  assert.strictEqual(restoreLegacyWeekOrder(migrated), migrated);
});
