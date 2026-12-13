import { dateKey } from "./planner.js";

export function courseLabel(course) {
  return course?.replace(/[（(][^()（）]*[)）]/gu, "")
    .replace(/\d+\s*분반\s*$/u, "")
    .replace(/\s+/g, " ").trim() || course;
}

export function syncDeadlineWeek(previous, dates, items) {
  const incoming = new Set(items.map(item => item.id));
  return [...previous.filter(item => !incoming.has(item.id) && !dates.includes(dateKey(new Date(item.due)))), ...items];
}
