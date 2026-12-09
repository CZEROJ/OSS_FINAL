export const dateKey = date => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(date);
export const formatTodoDate = date => date.replace(/^\d{2}(\d{2})-(\d{2})-(\d{2})$/, "$1.$2.$3");
export function todoDate(todo) {
  if (todo.date === null) return null;
  return todo.date || (todo.createdAt && dateKey(new Date(todo.createdAt)));
}
export function dDay(date, today = dateKey(new Date())) {
  if (!date) return "미등록";
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  if (!Number.isFinite(days)) return "미등록";
  return days === 0 ? "D-Day" : days > 0 ? `D-${days}` : `D+${-days}`;
}

// 구버전에서만 사용한 숫자 ID의 데모 항목을 제거합니다. 사용자 항목은 UUID입니다.
export function cleanDemoData(key, value) {
  if (!Array.isArray(value)) return value;
  if (key === "planner-todos") return value.filter(item => ![1, 2, 3].includes(item.id));
  if (key === "planner-exams") return value.filter(item => ![1, 2, 3, 4, 5, 6].includes(item.id));
  if (key === "planner-favorites") return value.filter(id => typeof id !== "number");
  if (key === "planner-events") return value.filter(item => !/^sample-|^exam-[1-6]$/.test(String(item.id)));
  if (key === "planner-chat") return value.flatMap(thread => {
    if (typeof thread.id !== "number") return [thread];
    const messages = thread.id === 0 ? thread.messages.slice(4) : thread.messages;
    return messages.length ? [{ ...thread, id: `saved-${thread.id}`, title: messages[0].text.slice(0, 32), messages }] : [];
  });
  return value;
}

export function weeklyCounts(todos, monday) {
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
    const key = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(value => String(value).padStart(2, "0")).join("-");
    return todos.filter(todo => todo.date !== null && todo.isCompleted && todo.completedAt && dateKey(new Date(todo.completedAt)) === key).length;
  });
}

export function weekStart(offset = 0, now = new Date()) {
  const today = new Date(`${dateKey(now)}T00:00:00`);
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() + 6) % 7 + offset * 7);
}

export function practiceSuggestion(title) {
  const subject = title?.replace(/(?:\s*·)?\s*원서접수\s*(?:시작|마감)$/, "");
  return [subject ? `${subject} 기출문제 1회 풀기` : "기출문제 1회 풀기", "틀린 문제를 다음 복습에 활용", 85];
}
