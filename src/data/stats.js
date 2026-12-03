import { dateKey } from "./planner.js";
import { weekDates, weekTasks } from "./weekTasks.js";

function completion(todos) {
  const total = todos.length;
  const completed = todos.filter(todo => todo.isCompleted).length;
  const ratio = total ? completed / total : 0;
  return { total, completed, pending: total - completed, ratio };
}

export function weekLabel(offset) {
  if (offset === 0) return "이번 주";
  if (offset === -1) return "지난주";
  if (offset === 1) return "다음 주";
  return offset < 0 ? `${-offset}주 전` : `${offset}주 후`;
}

export function completionMessage(topDays, label) {
  if (!topDays.length) return `${label} 완료된 할 일이 없습니다.`;
  const names = topDays.map(day => `${day}요일`);
  const subject = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")}과 ${names.at(-1)}`;
  return `${subject}의 완료 건수가 가장 많습니다.`;
}


export function statsForWeek(todos, offset = 0, now = new Date()) {
  const dates = weekDates(dateKey(now), offset);
  const dailyTasks = dates.map(date => weekTasks(todos, date));
  const assigned = new Set(dailyTasks.flat());
  const counts = dailyTasks.map((tasks, index) => tasks.reduce((sum, todo) => {
    if (todo.backlog && Array.isArray(todo.parts)) {
      return sum + todo.parts.filter(part => part.date === dates[index] && part.done).length;
    }
    return sum + Number(Boolean(todo.isCompleted));
  }, 0));

  return { dates, week: completion([...assigned]), overall: completion(todos), counts };
}
