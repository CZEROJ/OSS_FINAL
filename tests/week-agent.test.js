import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createWeekAgent } from "../api/week-agent.js";
import { describeWeek, runWeekTurn } from "../src/data/weekAgent.js";
import { weekDates, weekTasks, weekTaskTitle } from "../src/data/weekTasks.js";

const today = "2026-12-02";
const dates = weekDates(today);
const [mon, tue, wed, , fri, , sun] = dates;
const nextWeek = "2026-12-07";
const tasks = [
  { id: 7, task: "복습", date: mon, isCompleted: true, color: "mint" },
  { id: "b", task: "복습", date: wed, isCompleted: false },
  { id: "c", task: "장보기", date: sun },
  { id: "other", task: "다른 주의 할 일", date: nextWeek },
];
const request = (generate, options = {}) => runWeekTurn({
  todos: tasks, dates, today, message: "주간 요청", history: [], signal: new AbortController().signal, generate, ...options,
});
test("밥먹기 12~1시 추가는 목록과 시간표를 함께 저장하며 기존 할 일을 재사용한다", async () => {
  const message = "밥먹기 12~1시로 추가해줘";
  const generate = () => assert.fail("명시한 시간대의 추가는 모델의 완료 문구에 의존하지 않는다");
  const created = await request(generate,{message});
  const task = created.todos.find(t => t.task === "밥먹기");
  assert.deepEqual(created.blocks.map(b => [b.task,b.day,b.start,b.end]),[[task.id,today,720,780]]);
  const reused = await request(generate,{message,todos:created.todos});
  assert.equal(reused.todos.length,created.todos.length);
  assert.equal(reused.blocks[0].task,task.id);
  await assert.rejects(request(generate,{message,todos:created.todos,blocks:created.blocks}),/다른 블록/);
});

test("시간대가 여러 개인 요청을 한 할 일 제목으로 합치지 않는다", async () => {
  const items = [{ title: "수학", start: 540, end: 600 }, { title: "영어", start: 600, end: 660 }];
  const result = await request(() => items.map((args, index) => ({
    functionCall: { name: "schedule_today_block", args: index === 0 ? args : { ...args, reply: "두 일정을 배치했어요." } },
  })), { message: "수학 9~10시, 영어 10~11시로 추가해줘" });
  assert.deepEqual(result.changes.filter(change => change.op === "schedule_block")
    .map(({ title, block: { start, end } }) => ({ title, start, end })), items);
});

test("오늘 블록 생성과 시간 변경은 같은 할 일과 블록을 유지하고 충돌 시 저장하지 않는다", async () => {
  const schedule = args => [{functionCall:{name:"schedule_today_block",args:{...args,reply:"완료"}}}];
  const first = await request(() => schedule({title:"발표 준비",start:840,end:900}));
  const block = first.blocks[0];
  assert.equal(first.todos.find(task => task.id === block.task).task,"발표 준비");
  const options = {todos:first.todos,blocks:first.blocks};
  const resized = await request(() => schedule({blockId:block.id,start:840,end:930}),options);
  assert.deepEqual(resized.blocks,[{...block,end:930}]);
  await assert.rejects(request(({steps}) => steps.length ? [{text:"시간 충돌"}] :
    schedule({title:"추가 공부",start:870,end:915}),options),/다른 블록/);
  assert.equal(first.blocks[0].end,900);
});
function edit(edits, reply) {
  const calls = [];
  for (const { op, ...task } of edits) {
    const name = op + "_tasks";
    if (calls.at(-1)?.functionCall.name !== name) calls.push({ functionCall: { name, args: { tasks: [] } } });
    calls.at(-1).functionCall.args.tasks.push(task);
  }
  if (reply) calls.at(-1).functionCall.args.reply = reply;
  return calls;
}

test("삭제한 블록은 과거 기록으로 구분하고 Today에서 숨겨진 블록은 같은 시간을 점유하지 않는다", async () => {
  const deleted = { id: "deleted", day: today, task: "b", start: 540, end: 600 };
  const orphan = { ...deleted, id: "orphan", task: "other" }; // This task is now scheduled next week.
  const history = [{ message: "복습을 9시에 배치해 줘", reply: "배치했어요.",
    changes: [{ op: "schedule_block", block: deleted, title: "복습" }] }];
  let sent;
  const server = createServer(createWeekAgent({ apiKey: "test-only", fetchImpl: async (_url, init) => {
    sent = JSON.parse(init.body);
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [
      { functionCall: { name: "schedule_today_block", args: { taskId: "b", start: 540, end: 600, reply: "다시 배치했어요." } } },
    ] } }] });
  } }));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const result = await request(async payload => {
      assert.deepEqual(payload.timetable.blocks, []);
      assert.ok(payload.timetable.tasks.some(task => task.id === "b"));
      const response = await fetch("http://127.0.0.1:" + server.address().port, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      assert.equal(response.status, 200);
      return (await response.json()).parts;
    }, { blocks: [orphan], history, message: "삭제한 복습을 같은 시간에 다시 배치해 줘" });
    assert.match(sent.contents[1].parts[0].text, /"currentStatus":"no_longer_scheduled"/);
    assert.equal(result.todos, tasks);
    assert.equal(result.changes.length, 1);
    assert.equal(result.changes[0].block.task, "b");
    assert.notEqual(result.changes[0].block.id, deleted.id);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("같은 제목의 할 일도 실제 ID로 일괄 이동하고 한 번의 모델 호출로 끝낸다", async () => {
  let calls = 0;
  const result = await request(({ week }) => {
    assert.equal(++calls, 1);
    assert.equal(week.length, 7);
    assert.equal(week.flatMap(day => day.tasks).some(task => task.id === "other"), false);
    return edit([
      { op: "move", id: "7", date: mon, to: sun },
      { op: "move", id: "b", date: wed, to: sun, beforeId: "7" },
    ], "두 건을 일요일로 옮겼어요.");
  });
  assert.deepEqual(weekTasks(result.todos, sun).map(t => t.id), ["c", "b", 7]);
  assert.equal(result.todos.find(t => t.id === 7).isCompleted, true);
  assert.equal(result.todos.find(t => t.id === 7).color, "mint");
  assert.equal(result.todos.find(t => t.id === "other"), tasks[3]);
  assert.equal(tasks[0].date, mon);
});

test("새로 받은 ID로 다시 도구를 호출하고 초안과 원본을 따로 유지한다", async () => {
  let newId;
  const result = await request(({ steps }) => {
    if (!steps.length) return edit([{ op: "add", date: tue, title: "초안" }]);
    if (steps.length === 1) {
      newId = steps[0].results[0].changes[0].id;
      return [{ functionCall: { name: "read_week", args: {} } }];
    }
    assert.equal(steps[1].results[0].week[1].tasks[0].id, newId);
    return edit([
      { op: "update", id: newId, date: tue, title: "완성본", done: true },
      { op: "copy", id: newId, date: tue, to: fri },
      { op: "delete", id: newId, date: tue },
    ], "금요일에 복사본을 남겼어요.");
  });
  const copy = weekTasks(result.todos, fri)[0];
  assert.notEqual(copy.id, newId);
  assert.equal(copy.task, "완성본");
  assert.equal(copy.isCompleted, false);
  assert.deepEqual(weekTasks(result.todos, tue), []);
  assert.deepEqual(result.deletions, [{ id: newId, day: undefined }]);
});

test("다른 주를 건드리는 호출은 앞 단계의 변경까지 버리고 Gemini가 정정할 수 있다", async () => {
  const result = await request(({ steps }) => {
    if (!steps.length) return edit([{ op: "add", date: mon, title: "취소될 작업" }]);
    if (steps.length === 1) return edit([{ op: "move", id: "b", date: wed, to: nextWeek }], "저장했어요.");
    assert.equal(steps[1].results[0].rolledBack, true);
    return edit([{ op: "move", id: "b", date: wed, to: sun }], "일요일로 옮겼어요.");
  });
  assert.equal(result.todos.length, tasks.length);
  assert.equal(result.changes.length, 1);
  assert.equal(result.todos.find(t => t.id === "b").date, sun);
});

test("잘못된 ID 뒤에 텍스트만 보내도 변경 성공으로 처리하지 않는다", async () => {
  await assert.rejects(request(({ steps }) => steps.length ? [{ text: "끝났어요." }] :
    edit([{ op: "delete", id: "b", date: wed }, { op: "delete", id: "other", date: mon }], "삭제했어요.")), /없어요/);
  assert.equal(tasks.length, 4);
});

test("대화와 추천은 읽기 전용으로 끝나고 직전 요청 및 적용 내역을 전달한다", async () => {
  const history = [{ message: "옮겨 줘", reply: "옮겼어요.", changes: [{ op: "move", id: "b", date: wed, to: fri }] }];
  const result = await request(input => {
    assert.deepEqual(input.history, history);
    return [{ text: "그 할 일을 주말로 옮기는 방법도 있어요." }];
  }, { history });
  assert.equal(result.todos, tasks);
  assert.deepEqual(result.changes, []);
});

test("예전 분할 항목의 이름과 완료 상태를 해당 날짜에만 적용한다", async () => {
  const parts = [{ date: wed, done: true, minutes: 10 }, { date: wed, done: false, minutes: 10 }, { date: nextWeek, done: true, minutes: 20 }];
  const split = [{ id: "s", task: "과목", backlog: true, parts, estimatedMinutes: 40 }];
  const result = await request(() => edit([{ op: "update", id: "s", date: wed, title: "이번 수업", done: false }], "수정했어요."), { todos: split });
  assert.deepEqual(result.todos[0].parts.map(p => p.done), [false, false, true]);
  assert.equal(result.todos[0].parts[2], parts[2]);
  assert.equal(weekTaskTitle(result.todos[0], nextWeek), "과목");
  assert.equal(describeWeek(result.todos, dates)[2].tasks[0].title, "이번 수업");
});

test("요청 중단이나 통신 실패 뒤에는 초안을 게시하지 않는다", async () => {
  const controller = new AbortController();
  await assert.rejects(request(({ steps }) => {
    if (!steps.length) return edit([{ op: "delete", id: "b", date: wed }]);
    controller.abort();
    return [{ text: "완료" }];
  }, { signal: controller.signal }), { name: "AbortError" });
  assert.ok(tasks.some(t => t.id === "b"));
});

test("API가 여러 도구의 호출 ID와 서명을 그대로 이어 주고 키는 서버에서만 전송한다", async () => {
  let sent;
  const server = createServer(createWeekAgent({ apiKey: "test-only", fetchImpl: async (_url, init) => {
    assert.equal(init.headers["x-goog-api-key"], "test-only");
    sent = JSON.parse(init.body);
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "응답" }] } }] });
  } }));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const url = "http://127.0.0.1:" + server.address().port;
    const calls = ["a", "b"].map(id => ({ functionCall: { name: "read_week", args: {}, id }, thoughtSignature: "signature-" + id }));
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      today, week: describeWeek(tasks, dates), message: "확인해 줘", history: [], steps: [{ parts: calls, results: [{ week: [] }, { week: [] }] }],
    }) });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { parts: [{ text: "응답" }] });
    assert.deepEqual(sent.contents.at(-2).parts, calls);
    assert.deepEqual(sent.contents.at(-1).parts.map(p => p.functionResponse.id), ["a", "b"]);
    assert.equal(JSON.stringify(sent).includes("test-only"), false);
    assert.equal((await fetch(url)).status, 405);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("Gemini 지연은 해당 모델 호출만 재시도하고 이동은 한 번만 적용한다", async () => {
  const id = "original-task", title = "똥싸기", thu = dates[3];
  const original = [{ id, task: title, date: wed, isCompleted: false }];
  const requests = [];
  const server = createServer(createWeekAgent({ apiKey: "test-only", fetchImpl: async (_url, init) => {
    requests.push(init.body);
    if (requests.length === 1) throw new DOMException("deadline", "TimeoutError");
    return Response.json({ candidates: [{ finishReason: "STOP", content: {
      parts: edit([{ op: "move", id, date: wed, to: thu }], "목요일로 옮겼어요."),
    } }] });
  } }));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const result = await request(async payload => {
      const response = await fetch("http://127.0.0.1:" + server.address().port, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      assert.equal(response.status, 200);
      return (await response.json()).parts;
    }, { todos: original, message: "똥싸기 목요일로 옮겨봐", history: [
      { message: "오늘 똥싸기 추가해 줘", reply: "오늘 할 일에 추가했어요.", changes: [{ op: "add", id, title, date: wed }] },
    ] });
    assert.equal(requests.length, 2);
    assert.equal(requests[0], requests[1]);
    assert.equal(result.changes.length, 1);
    assert.deepEqual(result.todos.map(t => [t.id, t.date]), [[id, thu]]);
    assert.equal(original[0].date, wed);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("두 번 지연되면 504를 반환하고 사용 한도 오류는 재시도하지 않는다", async () => {
  const statuses = [504, 504, 429];
  const server = createServer(createWeekAgent({ apiKey: "test-only", fetchImpl: async () =>
    new Response(null, { status: statuses.shift(), headers: { "Retry-After": "0" } }) }));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const post = () => fetch("http://127.0.0.1:" + server.address().port, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ today, week: describeWeek(tasks, dates), message: "옮겨 줘", history: [], steps: [] }),
    });
    const timeout = await post();
    assert.equal(timeout.status, 504);
    assert.match((await timeout.json()).error, /저장되지 않았어요/);
    assert.deepEqual(statuses, [429]);
    assert.equal((await post()).status, 429);
    assert.deepEqual(statuses, []);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
