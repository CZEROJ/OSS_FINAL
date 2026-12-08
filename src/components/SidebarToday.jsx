import { sortTodoRows } from "../data/todoOrder";
import { DeleteTaskButton } from "./DeleteTaskButton";
import "./SidebarToday.css";

export function SidebarToday({ todos, sortMode, dispatch }) {
  const rows = sortTodoRows(todos, sortMode);

  return <section className="sidebar-today" aria-labelledby="sidebar-today-title">
    <h2 id="sidebar-today-title">오늘 할 일</h2>
    {rows.length ? <ul>
      {rows.map(todo => <li key={todo.id}>
        <label>
          <input type="checkbox" checked={Boolean(todo.isCompleted)}
            onChange={() => dispatch({ type: "TOGGLE", payload: todo.id, day: todo.day })} />
          <span className={todo.isCompleted ? "done" : undefined}>{todo.task}</span>
        </label>
        <DeleteTaskButton label={todo.task + " 삭제"}
          onClick={() => dispatch({ type: "DELETE", payload: todo.id, day: todo.day })} />
      </li>)}
    </ul> : <p>오늘 할 일이 없습니다.</p>}
  </section>;
}
