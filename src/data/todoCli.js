import { describeImportance } from "./importance.js";
import { formatTodoDate } from "./planner.js";
import { scheduledDates, weekTaskDone, weekTasks, weekTaskTitle } from "./weekTasks.js";

export const taskUsage = {
  add: "add 제목 [--d 날짜] [--i 0~100]",
  delete: "delete 제목 --d 날짜",
  done: "done 제목 [--date 날짜]",
  reopen: "reopen 제목 [--date 날짜]",
  move: "move 제목 --to 날짜 [--date 기존날짜]",
};

export const simpleTaskCommands = new Map([
  ["추가", "add"], ["검색", "search"],
]);

export function parseSimpleTask(command, argument, today) {
  const words = argument.trim().split(/\s+/).filter(Boolean);
  const isDate = word => /^(오늘|내일|\d{2}\.\d{2}|\d{4}-\d{2}-\d{2})$/.test(word);
  if (command === "검색") {
    if (!words.length) throw Error("검색할 단어를 입력하세요. 예: 검색 발표");
    return { filter: "All", search: words.join(" ").toLowerCase() };
  }
  if (simpleTaskCommands.get(command) === "add") {
    if (!words.length) throw Error("할 일 제목을 입력하세요. 예: 추가 발표 준비 내일");
    const date = words.length > 1 && isDate(words.at(-1)) ? readDate(words.pop(), today) : undefined;
    return { title: words.join(" "), date };
  }
  throw Error("알 수 없는 명령이에요.");
}

function readDate(value, today) {
  if (["today", "오늘"].includes(value)) return today;
  if (["tomorrow", "내일"].includes(value))
    return new Date(Date.parse(today + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
  if (/^\d{2}\.\d{2}$/.test(value)) value = today.slice(0, 4) + "-" + value.replace(".", "-");
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(value + "T00:00:00Z");
    if (Number.isFinite(+date) && date.toISOString().startsWith(value + "T")) return value;
  }
  throw Error("날짜는 MM.DD, YYYY-MM-DD, 오늘 또는 내일로 입력하세요.");
}

export function parseTaskCommand(command, argument, today) {
  if (!Object.hasOwn(taskUsage, command)) throw Error("알 수 없는 명령이에요.");
  const args = argument.trim().split(/\s+/).filter(Boolean);
  const options = {};
  const words = [];
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === "--") { words.push(...args.slice(i + 1)); break; }
    if (!token.startsWith("--")) { words.push(token); continue; }
    const key = token === "--d" ? "date" : token === "--i" ? "importance" : token.slice(2);
    const allowed = key === "date" ||
      (key === "importance" && command === "add") ||
      (key === "to" && command === "move");
    if (!allowed || Object.hasOwn(options, key))
      throw Error("사용법: " + taskUsage[command]);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw Error(token + " 뒤에 값을 입력하세요.");
    if (key === "date" || key === "to") options[key] = readDate(value, today);
    if (key === "importance") {
      if (value === "none") options.importance = null;
      else if (/^\d{1,3}$/.test(value) && Number(value) <= 100) options.importance = Number(value);
      else throw Error("중요도는 0~100 사이 정수 또는 none으로 입력하세요.");
    }
  }
  const title = words.join(" ");
  if (title && (command !== "delete" || options.date) && (command !== "move" || options.to)) return { ...options, title };
  throw Error("사용법: " + taskUsage[command]);
}

export function cliRows(todos, date) {
  return (date ? weekTasks(todos, date) : todos).map(todo => ({
    id: todo.id, title: date ? weekTaskTitle(todo, date) : todo.task,
    done: date ? weekTaskDone(todo, date) : !!todo.isCompleted,
    dates: date ? [date] : scheduledDates(todo), importance: todo.importance ?? null,
    day: date && todo.backlog && todo.parts?.length ? date : undefined,
  }));
}

export function formatRow(row) {
  return `[${row.done ? "x" : " "}] ${row.title} · ${row.dates.map(formatTodoDate).join(", ") || "미배정"} · ${describeImportance(row.importance).text}`;
}
