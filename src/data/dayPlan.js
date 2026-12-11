import { todoDate } from "./planner.js";
import { weekTaskTitle } from "./weekTasks.js";

export const blockClock = minutes => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, "0")).join(":");

export function todayTasks(todos, day) {
  return todos.flatMap(todo => {
    if (todo.date === null) return [];
    if (!todo.backlog) return todoDate(todo) === day ? [todo] : [];
    const parts = (todo.parts || []).filter(part => part.date === day);
    return parts.length ? [{ ...todo, task: weekTaskTitle(todo, day), day,
      minutes: parts.reduce((sum, part) => sum + part.minutes, 0), isCompleted: parts.every(part => part.done) }] : [];
  });
}

export function visibleDayBlocks(blocks, day, tasksById) {
  return blocks.filter(block => block.day === day && tasksById.has(block.task));
}

export function arrangeBlocks(blocks) {
  const placed = [];
  let group = [];
  let ends = [];
  let until = 0;
  let minutes = 0;
  function finishGroup() {
    for (const item of group) placed.push({ ...item, columns: ends.length });
    group = [];
    ends = [];
  }
  for (const block of [...blocks].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (block.start >= until) finishGroup();
    let column = ends.findIndex(end => end <= block.start);
    if (column === -1) column = ends.length;
    ends[column] = block.end;
    group.push({ block, column });
    minutes += Math.max(0, block.end - Math.max(until, block.start));
    until = Math.max(until, block.end);
  }
  finishGroup();
  return { placed, minutes };
}
