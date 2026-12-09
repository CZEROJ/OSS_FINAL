import test from "node:test";
import assert from "node:assert/strict";
import { cliRows, parseSimpleTask, parseTaskCommand } from "../src/data/todoCli.js";
import { reduceTodos } from "../src/data/todoReducer.js";

test("delete requires a date and removes only the selected occurrence", () => {
  const today = "2026-12-08";
  const next = "2026-12-09";
  assert.throws(() => parseTaskCommand("delete", "발표준비", today));
  const { date, title } = parseTaskCommand("delete", "발표준비 --d 12.08", today);
  const tasks = [{ id: "split", task: title, backlog: true, parts: [{ date }, { date: next }] },
    { id: "other", task: title, date: next }];
  const [row] = cliRows(tasks, date);
  const result = reduceTodos(tasks, { type: "DELETE", payload: row.id, day: row.day });
  assert.equal(cliRows(result, date).length, 0);
  assert.equal(cliRows(result, next).length, 2);
});

test("short options accept month.day in the current year", () => {
  const parse = args => parseTaskCommand("add", args, "2026-12-08");
  assert.deepEqual(parse("발표준비 --d 12.08 --i 80"), {
    title: "발표준비", date: "2026-12-08", importance: 80,
  });
  assert.throws(() => parse("발표준비 --d 02.29"));
  assert.throws(() => parse("발표준비 --i 80 --importance 90"));
});

test("Korean shortcuts accept titles, optional dates and multiword searches", () => {
  const parse = (cmd, args) => parseSimpleTask(cmd, args, "2026-12-31");
  assert.deepEqual(parse("추가", "발표 준비 내일"), { title: "발표 준비", date: "2027-01-01" });
  assert.equal(parse("추가", "내일 할 일").title, "내일 할 일");
  assert.deepEqual(parse("검색", "발표 준비"), { filter: "All", search: "발표 준비" });
  assert.throws(() => parse("검색", ""));
});

test("CLI accepts zero importance and relative dates across year boundaries", () => {
  assert.deepEqual(parseTaskCommand("add", "기말 발표 --importance 0 --date 내일", "2026-12-31"),
    { title: "기말 발표", importance: 0, date: "2027-01-01" });
  assert.throws(() => parseTaskCommand("list", "", "2026-12-31"));
});

test("CLI rejects invalid calendar days, scores and unsupported or missing options", () => {
  for (const [cmd, args] of [["add", "회의 --date 2026-02-29"], ["add", "회의 --importance 101"],
    ["done", "회의 --to 내일"], ["move", "회의"], ["importance", "회의 --importance"]])
    assert.throws(() => parseTaskCommand(cmd, args, "2026-12-08"));
});

test("date-scoped commands use the title and completion state of that occurrence", () => {
  const todo = { id: "one", task: "발표", backlog: true, parts: [
    { date: "2026-12-08", title: "자료 정리", done: true },
    { date: "2026-12-09", title: "리허설", done: false },
  ] };
  const [row] = cliRows([todo], "2026-12-08");
  assert.equal(row.title, "자료 정리");
  assert.equal(row.done, true);
  assert.equal(row.day, "2026-12-08");
  assert.equal(cliRows([todo], "2026-12-10").length, 0);
});
