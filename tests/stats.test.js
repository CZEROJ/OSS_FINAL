import test from "node:test";
import assert from "node:assert/strict";
import { completionMessage, statsForWeek, weekLabel } from "../src/data/stats.js";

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

