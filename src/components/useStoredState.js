import { cleanDemoData, dateKey } from "../data/planner";
import { useEffect, useState } from "react";

export function useStoredState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved === null) return initialValue;
      const parsed = JSON.parse(saved);
      const cleaned = cleanDemoData(key, parsed);
      if (JSON.stringify(cleaned) !== saved && !localStorage.getItem(key + '-before-demo-cleanup')) {
        localStorage.setItem(key + '-before-demo-cleanup', saved);
      }
      if (key === "planner-todos" && Array.isArray(cleaned)) {
        const today = dateKey(new Date());
        const todos = cleaned.map(todo => todo.backlog == null && Object.hasOwn(todo, "estimatedMinutes") ? { ...todo, backlog: true } : todo.date || todo.createdAt ? todo : { ...todo, date: today });
        if (!localStorage.getItem("planner-legacy-allocations-cleared")) {
          const migrated = todos.map(todo => todo.backlog && Array.isArray(todo.parts) && todo.parts.length
            ? { ...todo, parts: [] } : todo);
          localStorage.setItem(key, JSON.stringify(migrated));
          localStorage.setItem("planner-legacy-allocations-cleared", "1");
          return migrated;
        }
        return todos;
      }
      return cleaned;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}
