import { useContext } from "react";
import { Context } from "./context/TodoContext";
import { DeleteTaskButton } from "./DeleteTaskButton";
import { Segments } from "./ui";
import "./TodoPlanner.css";

const filters = ["All", "Active", "Completed"];
export function TodoPlanner({ todos, filter, setFilter }) {
  const { dispatch } = useContext(Context);
  const visible = todos.filter(todo => filter === "All" || todo.isCompleted === (filter === "Completed"));


  return <section className="original-todo" aria-label="오늘 할 일">
    <div className="task-sheet">
    <div className="task-toolbar"><Segments label="할 일 필터" options={filters} labels={["전체", "미완료", "완료"]} selected={filter} onChange={setFilter} />
    </div>
    <ul>{visible.map(todo => <li key={todo.id} draggable onDragStart={e => e.dataTransfer.setData("planner-task", String(todo.id))}>
      <label><input type="checkbox" checked={todo.isCompleted} onChange={() => dispatch({ type: "TOGGLE", payload: todo.id, day: todo.day })} />
        <span className={todo.isCompleted ? "done" : ""}>{todo.task}{todo.minutes ? " · " + todo.minutes + "분" : ""}</span></label>
      <DeleteTaskButton label={todo.task + " 삭제"} onClick={() => dispatch({ type: "DELETE", payload: todo.id, day: todo.day })} />
    </li>)}
    {!visible.length && <li className="empty">{todos.length ? "이 상태의 할 일이 없습니다." : "등록된 할 일이 없습니다."}</li>}</ul>
    </div>
  </section>;
}


