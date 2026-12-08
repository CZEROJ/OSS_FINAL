import test from "node:test";
import assert from "node:assert/strict";
import { completionMessage, statsForMonth, statsForWeek, weekLabel } from "../src/data/stats.js";

import { todoDate } from "../src/data/planner.js";
import { reduceTodos } from "../src/data/todoReducer.js";
import { scheduledDates, weekTasks } from "../src/data/weekTasks.js";

const now = new Date("2026-12-02T12:00:00+09:00");

test("week navigation uses Korean Monday-to-Sunday dates and relative labels", () => {
  assert.deepEqual([-2, -1, 0, 1, 2].map(weekLabel), ["2주 전", "지난주", "이번 주", "다음 주", "2주 후"]);
  assert.equal(statsForWeek([], -1, now).dates[0], "2026-11-23");
  assert.equal(statsForWeek([], 0, now).dates[0], "2026-11-30");
  assert.equal(statsForWeek([], 0, now).dates.at(-1), "2026-12-06");
  assert.equal(statsForWeek([], 1, now).dates[0], "2026-12-07");
  assert.equal(statsForWeek([], 0, new Date("2026-12-06T15:00:00Z")).dates[0], "2026-12-07");
});

test("weekday bars count scheduled dates, while cards count original todos", () => {
  const completedAt = "2026-12-03T03:00:00Z";
  const todos = [
    { id: "monday", date: "2026-11-30", isCompleted: true, completedAt },
    { id: "tuesday", date: "2026-12-01", isCompleted: true, completedAt },
    { id: "wednesday", date: "2026-12-02", isCompleted: true, completedAt },
    { id: "split", backlog: true, date: "2026-12-01", parts: [
      { date: "2026-11-30", done: true },
      { date: "2026-12-02", done: true },
      { date: "2026-12-02", done: true },
      { date: "2026-12-08", done: false },
    ], isCompleted: false },
    { id: "complete-split", backlog: true, date: "2026-12-02", parts: [
      { date: "2026-12-03", done: true },
    ], isCompleted: true, completedAt },
    { id: "unassigned", backlog: true, parts: [], createdAt: completedAt },
  ];
  const result = statsForWeek(todos, 0, now);
  assert.deepEqual(result.week, { total: 5, completed: 4, pending: 1, ratio: 4 / 5 });
  assert.deepEqual(result.overall, { total: 6, completed: 4, pending: 2, ratio: 4 / 6 });
  assert.deepEqual(result.counts, [2, 1, 3, 1, 0, 0, 0]);
  const next = statsForWeek(todos, 1, now);
  assert.deepEqual(next.week, { total: 1, completed: 0, pending: 1, ratio: 0 });
  assert.deepEqual(next.overall, result.overall);
  assert.deepEqual(next.counts, [0, 0, 0, 0, 0, 0, 0]);

  const reopened = todos.map(todo => {
    if (todo.id === "tuesday") return { ...todo, isCompleted: false };
    if (todo.id === "split") return { ...todo, parts: todo.parts.map(part => ({ ...part, done: false })) };
    return todo;
  });
  assert.deepEqual(statsForWeek(reopened, 0, now).counts, [1, 0, 1, 1, 0, 0, 0]);
});

test("empty data returns zero counts and completion rates", () => {
  const empty = { total: 0, completed: 0, pending: 0, ratio: 0 };
  const result = statsForWeek([], 0, now);
  assert.deepEqual(result.week, empty);
  assert.deepEqual(result.overall, empty);
  assert.deepEqual(result.counts, [0, 0, 0, 0, 0, 0, 0]);
});

test("chart footer describes a single peak, tied days, and the selected empty week", () => {
  assert.equal(completionMessage(["화"], "이번 주"), "화요일의 완료 건수가 가장 많습니다.");
  assert.equal(completionMessage(["화", "목"], "이번 주"), "화요일과 목요일의 완료 건수가 가장 많습니다.");
  assert.equal(completionMessage(["월", "수", "금"], "이번 주"), "월요일, 수요일과 금요일의 완료 건수가 가장 많습니다.");
  for (const offset of [-2, -1, 0, 1, 2]) {
    assert.equal(completionMessage([], weekLabel(offset)), `${weekLabel(offset)} 완료된 할 일이 없습니다.`);
  }
});


test("an explicit null date survives persistence and is counted only in overall completion", () => {
  const date = "2026-12-02";
  const legacy = { id: "legacy", task: "Legacy", createdAt: now.toISOString(), isCompleted: false };
  const added = { id: "new", task: "New", date: null, isCompleted: false };
  let todos = reduceTodos([legacy], { type: "ADD", payload: added });
  todos = reduceTodos(todos, { type: "TOGGLE", payload: added.id });
  todos = JSON.parse(JSON.stringify(todos));
  assert.equal(todoDate(todos[1]), null);
  assert.deepEqual(scheduledDates(todos[1]), []);
  assert.deepEqual(weekTasks(todos, date), [legacy]);
  assert.equal(statsForWeek(todos, 0, now).overall.ratio, 0.5);
  assert.equal(statsForWeek(todos, 0, now).week.completed, 0);

  todos = reduceTodos(todos, { type: "SET_DATE", id: added.id, date });
  assert.equal(todoDate(todos[1]), date);
  assert.deepEqual(weekTasks(todos, date).map(todo => todo.id), ["legacy", "new"]);
  assert.equal(statsForWeek(todos, 0, now).counts[2], 1);

  todos = reduceTodos(todos, { type: "SET_DATE", id: added.id, date: null });
  assert.deepEqual(weekTasks(todos, date), [legacy]);
  assert.equal(todos[1].isCompleted, true);
  assert.equal(statsForWeek(todos, 0, now).overall.completed, 1);
});

test("explicit rescheduling preserves existing allocation details and task identity", () => {
  const part = { date: "2026-12-01", minutes: 30, done: true, title: "Original" };
  const legacy = { id: "legacy", backlog: true, parts: [part], estimatedMinutes: 30, isCompleted: true };
  const moved = reduceTodos([legacy], { type: "SET_DATE", id: legacy.id, date: "2026-12-02" });
  assert.deepEqual(moved[0].parts, [{ ...part, date: "2026-12-02" }]);
  assert.deepEqual(legacy.parts, [part]);
  const cleared = reduceTodos(moved, { type: "SET_DATE", id: legacy.id, date: null });
  assert.deepEqual(scheduledDates(cleared[0]), []);
  assert.equal(statsForWeek(cleared, 0, now).week.total, 0);
  assert.equal(statsForWeek(cleared, 0, now).overall.completed, 1);
});

test("monthly stats clip Monday-based weeks to the selected month and keep undated tasks in overall totals", () => {
  const todos = [
    { id: "previous", date: "2026-11-30", isCompleted: true },
    { id: "first", date: "2026-12-01", isCompleted: true },
    { id: "split", backlog: true, isCompleted: true, parts: [
      { date: "2026-12-06", done: true },
      { date: "2026-12-07", done: true },
      { date: "2027-01-01", done: true },
    ] },
    { id: "last", date: "2026-12-31", isCompleted: false },
    { id: "undated", date: null, isCompleted: true },
  ];
  const result = statsForMonth(todos, 0, now);
  assert.deepEqual(result.weeks, [
    { start: "2026-12-01", end: "2026-12-06", count: 2 },
    { start: "2026-12-07", end: "2026-12-13", count: 1 },
    { start: "2026-12-14", end: "2026-12-20", count: 0 },
    { start: "2026-12-21", end: "2026-12-27", count: 0 },
    { start: "2026-12-28", end: "2026-12-31", count: 0 },
  ]);
  assert.deepEqual(result.month, { total: 3, completed: 2, pending: 1, ratio: 2 / 3 });
  assert.equal(result.overall.total, 5);
  assert.equal(statsForMonth(todos, -1, now).dates.at(-1), "2026-11-30");
  assert.equal(statsForMonth(todos, 1, now).weeks[0].count, 1);
  assert.equal(statsForMonth([], 0, new Date("2024-01-31T15:00:00Z")).dates.at(-1), "2024-02-29");
});
