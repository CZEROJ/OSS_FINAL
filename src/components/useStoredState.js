import { restoreLegacyWeekOrder } from "../data/weekTasks";
import { normalizeImportance } from "../data/importance";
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
        return restoreLegacyWeekOrder(cleaned.map(item => {
          const todo = { ...item, importance: normalizeImportance(item.importance) };
          if (todo.backlog == null && Object.hasOwn(todo, "estimatedMinutes")) return { ...todo, backlog: true };
          if (todo.backlog || todo.date === null || todo.date || todo.createdAt) return todo;
          return { ...todo, date: today };
        }));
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
