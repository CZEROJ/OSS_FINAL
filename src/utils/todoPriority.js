const DAY_MS = 86_400_000;

function calendarDay(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  // Validate the date before accepting any overflow into another month.
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.getTime() / DAY_MS;
}

function daysUntil(dueDate, today) {
  if (typeof dueDate !== "string" || !/^\d{4,}-\d{2}-\d{2}$/.test(dueDate)) return null;
  const [year, month, day] = dueDate.split("-").map(Number);
  if (year < 1) return null;
  const dueDay = calendarDay(year, month, day);
  // Compare local calendar dates as day numbers to avoid daylight-saving offsets.
  const todayDay = calendarDay(today.getFullYear(), today.getMonth() + 1, today.getDate());
  return dueDay === null || todayDay === null ? null : dueDay - todayDay;
}

export function calculateTodoPriority(todo, today = new Date()) {
  const importance = Number.isFinite(todo.priority) ? Math.max(0, Math.min(100, todo.priority)) : 85;
  const remainingDays = daysUntil(todo.dueDate, today);
  const urgency = remainingDays === null ? 0 : Math.max(0, 100 - Math.max(0, remainingDays) * 10);
  const estimatedMinutes = Number.isInteger(todo.estimatedTime) && todo.estimatedTime > 0 ? todo.estimatedTime : null;
  const timePoints = estimatedMinutes === null ? 0 : Math.max(0, 300 - estimatedMinutes);
  const duration = timePoints / 3;
  // Use a common denominator to preserve exact ties for integer inputs.
  const total = (importance * 15 + urgency * 12 + timePoints) / 30;

  return { importance, urgency, duration, total, remainingDays, estimatedMinutes };
}

export function rankTodos(todos, today = new Date()) {
  return todos
    .map(todo => ({ todo, scores: calculateTodoPriority(todo, today) }))
    .sort((a, b) =>
      Number(Boolean(a.todo.isCompleted)) - Number(Boolean(b.todo.isCompleted)) ||
      b.scores.total - a.scores.total ||
      b.scores.importance - a.scores.importance
    );
}
