import test from "node:test";
import assert from "node:assert/strict";
import { syncDeadlineWeek } from "../src/data/assignmentDeadlines.js";

test("weekly LMS refresh replaces deadlines by due date without duplicating moved assignments", () => {
  const dates = ["2026-12-09"];
  const old = { id:"1", due:"2026-12-01T00:00:00Z" };
  const moved = { ...old, due:"2026-12-08T15:00:00Z" };
  const other = { id:"2", due:"2026-12-20T00:00:00Z" };
  const refreshed = syncDeadlineWeek([old, other], dates, [moved]);
  assert.deepEqual(refreshed, [other, moved]);
  assert.deepEqual(syncDeadlineWeek(refreshed, dates, [moved]), refreshed);
  assert.deepEqual(syncDeadlineWeek(refreshed, dates, []), [other]);
});
