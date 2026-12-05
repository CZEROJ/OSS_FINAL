import { useContext } from "react";
import { Context } from "./context/TodoContext";
import { DeleteTaskButton } from "./DeleteTaskButton";
import { ImportancePicker } from "./ImportancePicker";
import { sortTodoRows } from "../data/todoOrder";
import { TodoOrderGrip, TodoSort } from "./TodoOrderControls";
import { useTodoReorder } from "./useTodoReorder";
import { Segments } from "./ui";
import "./TodoPlanner.css";

const filters = ["All", "Active", "Completed"];
export function TodoPlanner({ todos, today, filter, setFilter, sortMode, setSortMode }) {
  const { dispatch } = useContext(Context);
  const reorder = useTodoReorder(dispatch);
  const visible = sortTodoRows(todos.filter(todo => filter === "All" || todo.isCompleted === (filter === "Completed")), sortMode, { date: () => today });
  const orderIds = sortMode === "manual" ? visible.filter(todo => !todo.isCompleted).map(todo => todo.id) : null;


  return <section className="original-todo" aria-label="오늘 할 일">
    <div className="task-sheet">
    <div className="task-toolbar"><Segments label="할 일 필터" options={filters} labels={["전체", "미완료", "완료"]} selected={filter} onChange={setFilter} />
      <TodoSort value={sortMode} onChange={setSortMode} />
    </div>
    <ul data-todo-order-list>{visible.map(todo => {
      const canReorder = Boolean(orderIds) && !todo.isCompleted;
      return <li key={todo.id} {...reorder.rowProps(todo.id, canReorder, today)} draggable onDragStart={event => {
        if (reorder.isReordering()) event.preventDefault();
        else event.dataTransfer.setData("planner-task", String(todo.id));
      }}>
      <TodoOrderGrip title={todo.task} enabled={canReorder}
        handlers={canReorder ? reorder.handlers(todo.id, orderIds, today) : undefined} />
      <label><input type="checkbox" checked={todo.isCompleted} onChange={() => dispatch({ type: "TOGGLE", payload: todo.id, day: todo.day })} />
        <span className={todo.isCompleted ? "done" : ""}>{todo.task}{todo.minutes ? " · " + todo.minutes + "분" : ""}</span></label>
      <div className="importance-actions">
        <ImportancePicker value={todo.importance} taskTitle={todo.task}
          onChange={value => dispatch({ type: "SET_IMPORTANCE", id: todo.id, value })} />
        <DeleteTaskButton label={todo.task + " 삭제"} onClick={() => dispatch({ type: "DELETE", payload: todo.id, day: todo.day })} />
      </div>
    </li>; })}
    {!visible.length && <li className="empty">{todos.length ? "이 상태의 할 일이 없습니다." : "등록된 할 일이 없습니다."}</li>}</ul>
    </div>
  </section>;
}


