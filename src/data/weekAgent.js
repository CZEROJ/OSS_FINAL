import { reduceTodos } from "./todoReducer.js";
import { weekTasks, weekTaskTitle } from "./weekTasks.js";
import { weekTools } from "../../shared/weekTools.js";

const weekdays = ["월", "화", "수", "목", "금", "토", "일"];
const isSplit = todo => todo.backlog && Array.isArray(todo.parts);

function isDone(todo, date) {
  return isSplit(todo) ? todo.parts.filter(part => part.date === date).every(part => part.done) : !!todo.isCompleted;
}

export function describeWeek(todos, dates) {
  return dates.map((date, index) => ({
    date, weekday: weekdays[index],
    tasks: weekTasks(todos, date).map(todo => ({
      id: String(todo.id), title: weekTaskTitle(todo, date), done: isDone(todo, date),
      ...(todo.dueDate && { dueDate: todo.dueDate }),
      ...(isSplit(todo) && { minutes: todo.parts.filter(p => p.date === date).reduce((n, p) => n + p.minutes, 0) }),
    })),
  }));
}

function findTask(todos, date, id) {
  const matched = weekTasks(todos, date).find(todo => String(todo.id) === id);
  if (!matched) throw Error(`${date} 목록에 ID ${id}인 할 일이 없어요.`);
  return matched;
}

function editTask(todos, dates, tool, edit) {
  if (!edit || typeof edit !== "object") throw Error("편집할 작업과 날짜가 필요해요.");
  const { op, required, optional } = tool;
  const { date, to, id, title, done, beforeId } = edit;
  if (!required.every(k => Object.hasOwn(edit, k)) || Object.keys(edit).some(k => !required.includes(k) && !optional.includes(k))) {
    throw Error("이 작업에 맞는 필드만 사용해 주세요.");
  }
  const transfer = op === "move" || op === "copy";
  if (!dates.includes(date) || (transfer && !dates.includes(to))) throw Error("날짜는 열린 주의 7일 중에서 선택해 주세요.");
  if ((op === "add" || title !== undefined) && (typeof title !== "string" || !title.trim())) throw Error("제목이 필요해요.");
  if (done !== undefined && typeof done !== "boolean") throw Error("완료 상태는 true 또는 false여야 해요.");
  const before = beforeId === undefined ? undefined : findTask(todos, to || date, beforeId).id;
  const source = op === "add" ? null : findTask(todos, date, id);
  let key = source?.id;
  let next = todos;
  let deletion;
  if (op === "add") {
    key = crypto.randomUUID();
    next = reduceTodos(todos, { type: "ADD", payload: { id: key, task: title.trim(), date, isCompleted: !!done,
      ...(done && { completedAt: new Date().toISOString() }) } });
    if (before !== undefined) next = reduceTodos(next, { type: "TRANSFER_WEEK_TASK", id: key, from: date, to: date, before });
  } else if (transfer) {
    if (op === "move" && date === to) {
      const rows = weekTasks(todos, date);
      const index = rows.findIndex(todo => todo.id === key);
      if (before === key || rows[index + 1]?.id === before) return { next: todos };
    }
    if (op === "copy") key = crypto.randomUUID();
    next = reduceTodos(todos, { type: "TRANSFER_WEEK_TASK", id: source.id, from: date, to, before, copyId: op === "copy" ? key : undefined });
  } else if (op === "delete") {
    const day = isSplit(source) ? date : undefined;
    next = reduceTodos(todos, { type: "DELETE", payload: key, day });
    deletion = { id: key, day };
  } else {
    if (title === undefined && done === undefined) throw Error("수정할 제목 또는 완료 상태가 필요해요.");
    const day = isSplit(source) ? date : undefined;
    if (title !== undefined && title.trim() !== weekTaskTitle(source, date)) {
      next = reduceTodos(next, { type: "EDIT", day, payload: { id: key, task: title.trim() } });
    }
    if (done !== undefined && (isSplit(source) ? source.parts.some(p => p.date === date && !!p.done !== done) : isDone(source, date) !== done)) {
      next = reduceTodos(next, { type: "SET_DONE", payload: key, day, done });
    }
  }
  if (next === todos) return { next };
  const change = { op, id: String(key), title: title?.trim() ?? weekTaskTitle(source, date), date };
  if (transfer) change.to = to;
  if (op === "copy") change.sourceId = id;
  if (beforeId !== undefined) change.beforeId = beforeId;
  if (op === "update") {
    change.previousTitle = weekTaskTitle(source, date);
    change.previousDone = isDone(source, date);
  }
  if (done !== undefined) change.done = done;
  return { next, change, deletion };
}

// Tool calls operate on an immutable draft. The caller publishes it once, after a successful turn.
export async function runWeekTurn({ todos, dates, today, message, history, generate, signal }) {
  const week = describeWeek(todos, dates);
  const steps = [];
  let draft = todos, changes = [], deletions = [], toolError = "";
  for (let round = 0; round < 8; round++) {
    signal.throwIfAborted();
    const parts = await generate({ today, week, message, history, steps }, signal);
    signal.throwIfAborted();
    const calls = parts.filter(part => part.functionCall).map(part => part.functionCall);
    if (!calls.length) {
      if (toolError) throw Error(toolError);
      const reply = parts.filter(part => !part.thought && part.text).map(part => part.text).join("").trim();
      if (!reply) throw Error("Gemini가 빈 응답을 보냈어요. 다시 시도해 주세요.");
      return { reply, todos: draft, changes, deletions };
    }
    let finalReply = "";
    let results = [];
    try {
      for (const { name, args = {} } of calls) {
        finalReply = "";
        if (name === "read_week") {
          results.push({ week: describeWeek(draft, dates) });
          continue;
        }
        if (!Object.hasOwn(weekTools, name) || !Array.isArray(args.tasks) || !args.tasks.length) throw Error("유효한 주간 편집 작업이 필요해요.");
        const applied = [];
        for (const edit of args.tasks) {
          const { next, change, deletion } = editTask(draft, dates, weekTools[name], edit);
          draft = next;
          if (change) {
            changes.push(change);
            applied.push(change);
          }
          if (deletion) deletions.push(deletion);
        }
        results.push({ changes: applied });
        if (typeof args.reply === "string") finalReply = args.reply.trim();
      }
      if (calls.some(call => Object.hasOwn(weekTools, call.name))) toolError = "";
    } catch (error) {
      // Roll back the whole request, including earlier successful tool rounds.
      draft = todos;
      changes = [];
      deletions = [];
      finalReply = "";
      toolError = error.message;
      results = calls.map(() => ({ error: toolError, rolledBack: true }));
    }
    if (finalReply) return { reply: finalReply, todos: draft, changes, deletions };
    steps.push({ parts, results });
  }
  throw Error("이번 요청을 마치지 못했어요. 변경 사항은 저장되지 않았어요.");
}
