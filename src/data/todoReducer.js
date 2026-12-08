import { normalizeImportance } from "./importance.js";
import { moveTodoInSubset, nextManualOrder } from "./todoOrder.js";
import { transferWeekTask, weekTaskDone, weekTasks } from "./weekTasks.js";

export function reduceTodos(previous, action) {
  if (action.type === "REORDER_TODOS") {
    const ids = new Set(action.ids);
    const scoped = action.day ? weekTasks(previous, action.day) : previous;
    const pending = scoped.filter(todo => ids.has(todo.id) &&
      !(action.day ? weekTaskDone(todo, action.day) : todo.isCompleted));
    return moveTodoInSubset(previous, pending, action);
  }
  if (action.type === "TRANSFER_WEEK_TASK") return transferWeekTask(previous, action);
  if (action.type === "SET_IMPORTANCE") return previous.map(todo => todo.id === action.id
    ? { ...todo, importance: normalizeImportance(action.value) }
    : todo);
  if (action.type === "SET_DATE") return previous.map(todo => {
    if (todo.id !== action.id) return todo;
    if (todo.backlog && todo.parts?.length) {
      return { ...todo, date: action.date, parts: todo.parts.map(part => ({ ...part, date: action.date })) };
    }
    return { ...todo, date: action.date, ...(todo.backlog && { backlog: false }) };
  });
  if (action.type === "EDIT_PART") return previous.map(todo => {
    if (todo.id !== action.id) return todo;
    let index = 0;
    let hasOwnTitle = false;
    const parts = todo.parts.flatMap(part => {
      if (part.date !== action.day || index++ !== action.index) return [part];
      hasOwnTitle = !!part.title;
      return action.remove ? [] : [{ ...part, ...(hasOwnTitle && action.title && { title: action.title }), minutes: action.minutes, done: action.done }];
    });
    const isCompleted = parts.every(part => part.done) && parts.reduce((sum, p) => sum + p.minutes, 0) >= Number(todo.estimatedMinutes);
    return { ...todo, task: hasOwnTitle ? todo.task : action.title || todo.task, color: action.remove ? todo.color : action.color, parts, isCompleted, completedAt: isCompleted ? todo.completedAt || new Date().toISOString() : null };
  });
  if (action.day && ["TOGGLE", "COMPLETE", "SET_DONE", "DELETE"].includes(action.type)) return previous.map(todo => {
    if (todo.id !== action.payload || !todo.parts?.some(p => p.date === action.day)) return todo;
    const done = action.type === "SET_DONE" ? action.done : action.type === "COMPLETE" || !todo.parts.filter(p => p.date === action.day).every(p => p.done);
    const parts = action.type === "DELETE" ? todo.parts.filter(p => p.date !== action.day)
      : todo.parts.map(p => p.date === action.day ? { ...p, done } : p);
    const isCompleted = parts.every(p => p.done) && parts.reduce((n,p) => n + p.minutes, 0) >= Number(todo.estimatedMinutes);
    return { ...todo, parts, isCompleted, completedAt: isCompleted ? new Date().toISOString() : null };
  });
  if (action.type === "ADD") {
    const todo = { ...action.payload, importance: normalizeImportance(action.payload.importance),
      manualOrder: nextManualOrder(previous), createdAt: new Date().toISOString() };
    return action.first ? [todo, ...previous] : [...previous, todo];
  }
  if (action.type === "EDIT") return previous.map(todo => {
    if (todo.id !== action.payload.id) return todo;
    if (action.day) return { ...todo, parts: todo.parts.map(p => p.date === action.day ? { ...p, title: action.payload.task } : p) };
    const parts = action.all && todo.backlog && todo.parts?.map(part =>
      part.title ? { ...part, title: action.payload.task } : part);
    return { ...todo, ...action.payload, ...(parts && { parts }) };
  });
  if (action.type === "DELETE") return previous.filter(todo => todo.id !== action.payload);
  if (["TOGGLE", "COMPLETE", "SET_DONE"].includes(action.type)) return previous.map(todo => {
    if (todo.id !== action.payload) return todo;
    const done = action.type === "SET_DONE" ? action.done : action.type === "COMPLETE" || !todo.isCompleted;
    if (!!todo.isCompleted === done) return todo;
    return { ...todo, isCompleted: done, ...(todo.parts && { parts: todo.parts.map(p => ({ ...p, done })) }),
      completedAt: done ? new Date().toISOString() : null };
  });
  return previous;
}
