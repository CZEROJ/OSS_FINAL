import { reduceTodos } from "./todoReducer.js";
import { todayTasks, visibleDayBlocks } from "./dayPlan.js";
import { manualTodoOrder } from "./todoOrder.js";
import { weekTasks, weekTaskDone as isDone, weekTaskTitle } from "./weekTasks.js";
import { weekTools } from "../../shared/weekTools.js";

const weekdays = ["월", "화", "수", "목", "금", "토", "일"];
const isSplit = todo => todo.backlog && Array.isArray(todo.parts);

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

// Resolve a single explicit clock-range command locally. Leave dates, compound
// requests and conversational references to the normal model/tool flow.
function timedAddition(message) {
  const match = message.trim().match(/^(?:오늘\s+)?([^\n]+?)\s+(?:(오전|오후|낮|밤)\s*)?(\d{1,2})(?::(\d{2}))?\s*시?\s*(?:[~～–-]|부터)\s*(?:(오전|오후|낮|밤)\s*)?(\d{1,2})(?::(\d{2}))?\s*(?:시|(?<=:\d\d))(?:까지)?\s*(?:로|에)?\s*(?:추가|배치)(?:해\s*(?:줘|주세요))?[.!]?$/u);
  if (!match) return null;
  const [,title,am,h1,m1,pm,h2,m2] = match;
  // An earlier time in the captured title belongs to a compound scheduling request.
  if (/\d\s*(?:시|:\d{2}|[~～–-]\s*\d|부터)/u.test(title)) return null;
  if (/내일|모레|어제|요일|\d\s*(?:월|일)|\d[./-]\d|다음\s*주|이번\s*주|매일|매주|오늘|그거|이거|방금|하고|말고|대신/.test(title)) return null;
  function minutes(hour,minute,period) {
    const h = Number(hour), m = Number(minute || 0);
    if (m > 59 || h > 23 || (period && (h < 1 || h > 12))) return NaN;
    return (period ? h % 12 + (period === "오전" ? 0 : 12) : h)*60 + m;
  }
  const start = minutes(h1,m1,am);
  let end = minutes(h2,m2,pm);
  if (!pm && end <= start && Number(h2) < 12) end += 720;
  if (!(start < end && end <= 1440)) return null;
  return {title,start,end};
}

// Tool calls operate on an immutable draft. The caller publishes it once, after a successful turn.
export async function runWeekTurn({ todos, blocks = [], dates, today, message, history, generate, signal }) {
  const week = describeWeek(todos, dates);
  const steps = [];
  let draft = todos, changes = [], deletions = [], toolError = "";
  let planned = blocks;
  const timed = timedAddition(message);
  for (let round = 0; round < 8; round++) {
    signal.throwIfAborted();
    const tasks = todayTasks(draft, today);
    const byId = new Map(tasks.map(task => [String(task.id), task]));
    const timetable = {
      tasks: manualTodoOrder(tasks).map(task => ({ id: String(task.id), title: task.task, done: !!task.isCompleted,
        ...(task.dueDate && { dueDate: task.dueDate }), ...(isSplit(task) && { minutes: task.minutes }) })),
      blocks: visibleDayBlocks(planned, today, byId).map(block => ({ ...block, title: byId.get(block.task).task })),
    };
    const parts = timed ? [{functionCall:{name:"schedule_today_block",args:timed}}] :
      await generate({ today, week, timetable, message, history, steps }, signal);
    signal.throwIfAborted();
    const calls = parts.filter(part => part.functionCall).map(part => part.functionCall);
    if (!calls.length) {
      if (toolError) throw Error(toolError);
      const reply = parts.filter(part => !part.thought && part.text).map(part => part.text).join("").trim();
      if (!reply) throw Error("Gemini가 빈 응답을 보냈어요. 다시 시도해 주세요.");
      return { reply, todos: draft, blocks:planned, changes, deletions };
    }
    let finalReply = "";
    let results = [];
    try {
      for (const { name, args = {} } of calls) {
        finalReply = "";
        if (name === "schedule_today_block") {
          const {start,end,blockId,taskId,title} = args;
          // Earlier calls in this batch may already have changed today's tasks or time slots.
          const currentTasks = todayTasks(draft, today);
          const currentBlocks = visibleDayBlocks(planned, today, new Set(currentTasks.map(task => String(task.id))));
          const existing = blockId ? currentBlocks.find(b => b.id === blockId) : null;
          if (blockId && !existing) throw Error("오늘 시간표에서 해당 블록을 찾지 못했어요.");
          if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > 1440 || start >= end)
            throw Error("시작과 종료 시간을 확인해 주세요.");
          if (currentBlocks.some(b => b.id !== blockId && b.start < end && start < b.end))
            throw Error("해당 시간에 다른 블록이 있어요. 원하는 다른 시간을 알려 주세요.");
          const key = taskId ?? existing?.task;
          const candidates = currentTasks.filter(t => key != null ? String(t.id) === String(key) : t.task === title?.trim());
          if (candidates.length > 1) throw Error("같은 이름의 할 일이 여러 개예요. 배치할 항목을 지정해 주세요.");
          let task = candidates[0];
          if (!task) {
            if (key != null) throw Error("오늘 목록에서 지정한 할 일을 찾지 못했어요.");
            const added = editTask(draft,[today],weekTools.add_tasks,{title,date:today});
            draft = added.next;
            changes.push(added.change);
            task = findTask(draft,today,added.change.id);
          }
          const block = {id:existing?.id ?? crypto.randomUUID(), day:today, task:String(task.id), start,end};
          planned = [...planned.filter(b => b.id !== block.id),block];
          const change = {op:"schedule_block", block, previous:existing, title:weekTaskTitle(task,today)};
          changes.push(change);
          results.push(change);
          const clock = minute => [Math.floor(minute/60),minute%60].map(n => String(n).padStart(2,"0")).join(":");
          finalReply = timed ? `오늘 시간표에 배치했어요. ${clock(start)}–${clock(end)} · ${change.title}` : typeof args.reply === "string" ? args.reply.trim() : "";
          toolError = "";
          continue;
        }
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
      if (timed) throw error;
      // Roll back the whole request, including earlier successful tool rounds.
      draft = todos;
      planned = blocks;
      changes = [];
      deletions = [];
      finalReply = "";
      toolError = error.message;
      results = calls.map(() => ({ error: toolError, rolledBack: true }));
    }
    if (finalReply) return { reply: finalReply, todos: draft, blocks:planned, changes, deletions };
    steps.push({ parts, results });
  }
  throw Error("이번 요청을 마치지 못했어요. 변경 사항은 저장되지 않았어요.");
}
