import { todoDate } from "./planner.js";

export function weekDates(today, offset = 0) {
  const dayMs = 86400000;
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  const monday = Date.parse(today) + (offset * 7 - weekday) * dayMs;
  return Array.from({length:7}, (_,i) => new Date(monday + i * dayMs).toISOString().slice(0,10));
}

export function weekOffsetForDate(today, date) {
  const monday = Date.parse(weekDates(today)[0]);
  return Math.floor((Date.parse(date) - monday) / (7 * 86400000));
}

export function moveMonth(month, offset) {
  const first = new Date(`${month}-01T00:00:00Z`);
  first.setUTCMonth(first.getUTCMonth() + offset);
  return first.toISOString().slice(0, 7);
}

export function monthDates(month) {
  const first = new Date(`${month}-01T00:00:00Z`);
  const next = Date.parse(`${moveMonth(month, 1)}-01`);
  const count = (next - first.getTime()) / 86400000;
  return {
    firstColumn: (first.getUTCDay() + 6) % 7 + 1,
    dates: Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`),
  };
}


export function weekTasks(todos, date) {
  return todos.filter(t => t.date !== null && (t.backlog && Array.isArray(t.parts)
    ? t.parts.some(p => p.date === date)
    : (t.date || t.dueDate || todoDate(t)) === date)
  ).sort((a,b) => (a.weekOrder?.[date] ?? Infinity) - (b.weekOrder?.[date] ?? Infinity));
}

export function scheduledDates(todo) {
  if (todo.date === null) return [];
  if (todo.backlog && Array.isArray(todo.parts)) {
    return [...new Set(todo.parts.map(part => part.date).filter(Boolean))].sort();
  }
  const date = todo.date || todo.dueDate || todoDate(todo);
  return date ? [date] : [];
}

export function weekTaskTitle(todo, date) {
  return todo.parts?.find(part => part.date === date && part.title)?.title ?? todo.task;
}

export function transferWeekTask(todos, { id, from, to, before, copyId }) {
  const source = weekTasks(todos, from).find(t => t.id === id);
  if (!source || (!copyId && from === to && before === id)) return todos;
  const split = source.backlog && Array.isArray(source.parts);
  let item = { ...source };
  if (copyId) {
    item = { ...item, id: copyId, date: to, createdAt: new Date().toISOString(),
      isCompleted: false, completedAt: null, weekOrder: {} };
    if (split) {
      item.parts = source.parts.filter(p => p.date === from).map(p => ({ ...p, date: to, done: false }));
      item.estimatedMinutes = item.parts.reduce((sum,p) => sum + p.minutes, 0);
    }
  } else if (from !== to) {
    if (split) {
      item.parts = source.parts.map(p => p.date === from ? { ...p, date: to } : p);
      if (item.date === from) item.date = to;
    }
    else item.date = to;
    item.weekOrder = { ...item.weekOrder };
    delete item.weekOrder[from];
  }
  const next = copyId ? [...todos, item] : todos.map(t => t === source ? item : t);
  const order = weekTasks(next,to).filter(t => t.id !== item.id).map(t => t.id);
  const index = order.indexOf(before);
  order.splice(index < 0 ? order.length : index, 0, item.id);
  const ranks = new Map(order.map((key,i) => [key,i]));
  return next.map(t => ranks.has(t.id) ? { ...t, weekOrder: { ...t.weekOrder, [to]: ranks.get(t.id) } } : t);
}
