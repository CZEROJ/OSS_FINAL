import test from "node:test";
import assert from "node:assert/strict";
import { changeStudyTimer, editStudySession, emptyStudyTimer, formatElapsed, removeStudySession, studyTotals } from "../src/data/studyTimer.js";

test("active and completed sessions split at Korean midnight and Monday", () => {
  const start = Date.parse("2026-12-06T23:50:00+09:00");
  const end = start + 20 * 60000;
  const active = changeStudyTimer(emptyStudyTimer, "start", start);
  const restored = JSON.parse(JSON.stringify(active));
  const expected = { today: 600000, week: 600000 };
  assert.deepEqual(studyTotals(restored, end), expected);
  const paused = changeStudyTimer(restored, "pause", end);
  assert.deepEqual(studyTotals(paused, end + 60000), expected);
  const resumed = changeStudyTimer(paused, "start", end + 60000);
  const stopped = changeStudyTimer(resumed, "pause", end + 120000);
  assert.equal(formatElapsed(stopped.elapsed), "00:21:00");
  const reset = changeStudyTimer(stopped, "stop", end + 120000);
  assert.deepEqual(changeStudyTimer(resumed, "stop", end + 120000), reset);
  assert.equal(reset.elapsed, 0);
  assert.deepEqual(studyTotals(reset, end + 120000), { today: 660000, week: 660000 });
  const edited = editStudySession(reset, reset.sessions[0], 600000);
  assert.deepEqual(studyTotals(JSON.parse(JSON.stringify(edited)), end + 120000), { today: 360000, week: 360000 });
  const corrected = removeStudySession(reset, reset.sessions[0]);
  assert.deepEqual(studyTotals(corrected, end + 120000), { today: 60000, week: 60000 });
  assert.equal(removeStudySession(stopped, stopped.sessions[1]).elapsed, 1200000);
});
