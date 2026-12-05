import { normalizeImportance } from "./importance.js";

export function manualTodoOrder(todos) {
  const ranks = new Map(todos.map((todo, index) => [todo.id, todo.manualOrder ?? index]));
  return todos.toSorted((a, b) => ranks.get(a.id) - ranks.get(b.id));
}

export function nextManualOrder(todos) {
  return 1 + todos.reduce((max, todo, index) => Math.max(max, todo.manualOrder ?? index), -1);
}

function registrationTime(todo) {
  const timestamp = Date.parse(todo.createdAt);
  return Number.isFinite(timestamp) ? timestamp : -Infinity;
}

export function sortTodoRows(rows, mode, { done = todo => todo.isCompleted, date } = {}) {
  const source = mode === "manual" ? manualTodoOrder(rows) : rows;
  const keys = new Map(source.map(todo => [todo.id, {
    done: Boolean(done(todo)),
    importance: normalizeImportance(todo.importance) ?? -1,
    date: mode === "manual" ? "" : date?.(todo) ?? "9999-99-99",
    created: registrationTime(todo),
  }]));
  return source.toSorted((a, b) => {
    const first = keys.get(a.id);
    const second = keys.get(b.id);
    const byCompletion = Number(first.done) - Number(second.done);
    if (byCompletion || mode === "manual") return byCompletion;
    const byImportance = second.importance - first.importance;
    const byDate = first.date.localeCompare(second.date);
    const byCriterion = mode === "importance" ? byImportance || byDate : byDate || byImportance;
    return byCriterion || first.created - second.created;
  });
}

export function applyTodoSubsetOrder(todos, ids) {
  const order = manualTodoOrder(todos);
  const visible = new Set(ids);
  const slots = order.filter(todo => visible.has(todo.id));
  if (slots.length !== ids.length || slots.every((todo, index) => todo.id === ids[index])) return todos;

  // Replace only the slots occupied by the visible subset.
  let cursor = 0;
  const ranks = new Map(todos.map((todo, index) => [todo.id, todo.manualOrder ?? index]));
  const reorderedRanks = new Map(slots.map(todo => [ids[cursor++], ranks.get(todo.id)]));
  return todos.map(todo => {
    const manualOrder = reorderedRanks.get(todo.id);
    return !visible.has(todo.id) || manualOrder === todo.manualOrder ? todo : { ...todo, manualOrder };
  });
}

export function moveTodoInSubset(todos, subset, { id, target, after }) {
  const allowed = new Set(subset.map(todo => todo.id));
  const ids = manualTodoOrder(todos).filter(todo => allowed.has(todo.id)).map(todo => todo.id);
  if (id === target || !ids.includes(id) || !ids.includes(target)) return todos;
  ids.splice(ids.indexOf(id), 1);
  ids.splice(ids.indexOf(target) + Number(Boolean(after)), 0, id);
  return applyTodoSubsetOrder(todos, ids);
}
