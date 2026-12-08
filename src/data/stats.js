import { dateKey } from "./planner.js";
import { monthDates, moveMonth, weekDates, weekTasks } from "./weekTasks.js";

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


function statsForDates(todos, dates) {
  const dailyTasks = dates.map(date => weekTasks(todos, date));
  const assigned = new Set(dailyTasks.flat());
  const counts = dailyTasks.map((tasks, index) => tasks.reduce((sum, todo) => {
    if (todo.backlog && Array.isArray(todo.parts)) {
      return sum + todo.parts.filter(part => part.date === dates[index] && part.done).length;
    }
    return sum + Number(Boolean(todo.isCompleted));
  }, 0));

  return { dates, period: completion([...assigned]), overall: completion(todos), counts };
}

export function statsForWeek(todos, offset = 0, now = new Date()) {
  const { period, ...stats } = statsForDates(todos, weekDates(dateKey(now), offset));
  return { ...stats, week: period };
}

export function statsForMonth(todos, offset = 0, now = new Date()) {
  const month = moveMonth(dateKey(now).slice(0, 7), offset);
  const { dates, firstColumn } = monthDates(month);
  const { period, overall, counts } = statsForDates(todos, dates);
  const weeks = [];
  // Each bucket starts on Monday and includes only dates within the month.
  for (let start = 0, length = 8 - firstColumn; start < dates.length; start += length, length = 7) {
    const end = Math.min(start + length, dates.length);
    weeks.push({
      start: dates[start],
      end: dates[end - 1],
      count: counts.slice(start, end).reduce((sum, count) => sum + count, 0),
    });
  }
  return { dates, month: period, overall, weeks };
}
