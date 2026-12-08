import { useEffect, useState } from "react";

export function TaskReminders({ todos, dispatch }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const due = todos.filter(todo => todo.reminder && !todo.isCompleted && todo.reminderSeen !== todo.reminder &&
    Date.parse(todo.reminder) <= now);
  return <div className="task-reminders" aria-live="polite">{due.map(todo =>
    <div key={todo.id}><span><strong>할 일 알림</strong> {todo.task}</span>
      <button type="button" onClick={() => dispatch({ type: "EDIT", payload: { id: todo.id, reminderSeen: todo.reminder } })}>확인</button>
    </div>)}</div>;
}
