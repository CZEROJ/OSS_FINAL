import { transferWeekTask } from "./weekTasks.js";

export function reduceTodos(previous, action) {
  if (action.type === "TRANSFER_WEEK_TASK") return transferWeekTask(previous, action);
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
    const todo = { ...action.payload, createdAt: new Date().toISOString() };
    return action.first ? [todo, ...previous] : [...previous, todo];
  }
  if (action.type === "EDIT") return previous.map(todo => {
    if (todo.id !== action.payload.id) return todo;
    if (action.day) return { ...todo, parts: todo.parts.map(p => p.date === action.day ? { ...p, title: action.payload.task } : p) };
    return { ...todo, ...action.payload };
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
