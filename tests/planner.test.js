import test from "node:test";
import assert from "node:assert/strict";
import { cleanDemoData, dDay, weeklyCounts } from "../src/data/planner.js";

test("데모 항목만 제외하고 사용자 데이터와 실제 Q-Net 일정은 유지한다", () => {
  const personal = { id: "user-uuid", task: "직접 등록" };
  assert.deepEqual(cleanDemoData("planner-todos", [{ id: 1 }, personal]), [personal]);
  const qnet = { id: "qnet-1320-live", source: "qnet" };
  const manualEvent = { id: "calendar-uuid" };
  assert.deepEqual(cleanDemoData("planner-events", [{ id: "exam-3" }, { id: "sample-0" }, qnet, manualEvent]), [qnet, manualEvent]);
  const userExam = { id: "exam-uuid" };
  assert.deepEqual(cleanDemoData("planner-exams", [{ id: 6 }, userExam]), [userExam]);
});

test("데모 대화 뒤에 사용자가 남긴 메시지를 보존한다", () => {
  const userMessages = [{ text: "실제 질문" }, { text: "실제 답변" }];
  const result = cleanDemoData("planner-chat", [{ id: 0, messages: [...Array.from({ length: 4 }, () => ({ text: "demo" })), ...userMessages] }]);
  assert.deepEqual(result[0].messages, userMessages);
  assert.deepEqual(cleanDemoData("planner-chat", result), result);
});

test("D-Day는 실제 날짜 차이로 계산한다", () => {
  assert.equal(dDay("2026-12-01", "2026-11-26"), "D-5");
  assert.equal(dDay("2026-11-26", "2026-11-26"), "D-Day");
  assert.equal(dDay("2026-11-25", "2026-11-26"), "D+1");
});

test("빈 통계는 0이며 선택한 주의 완료 기록만 집계한다", () => {
  const monday = new Date(2026, 10, 23);
  assert.deepEqual(weeklyCounts([], monday), [0, 0, 0, 0, 0, 0, 0]);
  const todos = [
    { isCompleted: true, completedAt: "2026-11-22T16:00:00Z" },
    { isCompleted: true, completedAt: "2026-11-26T03:00:00Z" },
    { isCompleted: false, completedAt: "2026-11-26T03:00:00Z" },
    { isCompleted: true, completedAt: "2026-11-16T03:00:00Z" },
  ];
  assert.deepEqual(weeklyCounts(todos, monday), [1, 0, 0, 1, 0, 0, 0]);
});
