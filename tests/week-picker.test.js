import test from "node:test";
import assert from "node:assert/strict";
import { monthDates, moveMonth, weekDates, weekOffsetForDate } from "../src/data/weekTasks.js";

test("monthly picker starts on Monday and handles leap years and year boundaries", () => {
  assert.equal(moveMonth("2026-12", 1), "2027-01");
  assert.equal(moveMonth("2027-01", -1), "2026-12");
  const february = monthDates("2024-02");
  assert.equal(february.firstColumn, 4);
  assert.equal(february.dates.at(-1), "2024-02-29");
  assert.equal(monthDates("2026-02").firstColumn, 7);
  assert.equal(monthDates("2026-06").firstColumn, 1);
});

test("selecting a date maps to its Monday-to-Sunday week, including dates before today", () => {
  const today = "2026-12-30";
  for (const [date, offset] of [
    ["2026-12-27", -1], ["2026-12-30", 0], ["2027-01-03", 0], ["2027-01-04", 1], ["2027-02-01", 5],
  ]) {
    assert.equal(weekOffsetForDate(today, date), offset);
    assert.ok(weekDates(today, offset).includes(date));
  }
});

