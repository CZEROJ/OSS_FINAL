import { useContext } from "react";
import { createPortal } from "react-dom";
import { Context } from "./context/TodoContext";
import { DeleteTaskButton } from "./DeleteTaskButton";
import { ImportancePicker } from "./ImportancePicker";
import { TaskDetails } from "./QuickAddOptions";
import { EditableTitle } from "./EditableTitle";
import { sortTodoRows } from "../data/todoOrder";
import { TodoOrderGrip, TodoSort } from "./TodoOrderControls";
import { Segments } from "./ui";
import { useTodoReorder } from "./useTodoReorder";
import "./TodoPlanner.css";

export function TodoPlanner({ todos, today, filter, setFilter, sortMode, setSortMode, onPlanDrag }) {
  const { dispatch } = useContext(Context);
  const reorder = useTodoReorder(dispatch,onPlanDrag);
  const visible = sortTodoRows(todos.filter(todo => filter === "All" || todo.isCompleted === (filter === "Completed")), sortMode, { date: () => today });
  const orderIds = sortMode === "manual" ? visible.filter(todo => !todo.isCompleted).map(todo => todo.id) : null;


  return <section className="original-todo" aria-label="오늘 할 일">
    {reorder.preview && createPortal(<div aria-hidden="true" className="week-task-flight" data-order-flight="" style={reorder.preview.style}>
      <span>⠿</span>{todos.find(todo => todo.id === reorder.preview.id)?.task}
    </div>,document.querySelector(".app"))}
    <div className="task-sheet">
    <div className="task-toolbar"><Segments label="할 일 필터" options={["All", "Active", "Completed"]}
      labels={["전체", "미완료", "완료"]} selected={filter} onChange={setFilter} />
      <TodoSort value={sortMode} onChange={setSortMode} />
    </div>
    <ul data-todo-order-list data-plan-day={today}>{visible.map(todo => {
      const canReorder = Boolean(orderIds) && !todo.isCompleted;
      return <li key={todo.id} data-plan-task={todo.id} {...reorder.rowProps(todo.id, canReorder, today)} draggable onDragStart={event => {
        if (reorder.isReordering()) event.preventDefault();
        else event.dataTransfer.setData("planner-task", String(todo.id));
      }}>
      <TodoOrderGrip title={todo.task} enabled={canReorder}
        handlers={canReorder ? reorder.handlers(todo.id, orderIds, today) : undefined} />
      <input type="checkbox" aria-label={todo.task + " 완료"} checked={todo.isCompleted} onChange={() => dispatch({ type: "TOGGLE", payload: todo.id, day: todo.day })} />
      <EditableTitle className={"week-task-title " + (todo.isCompleted ? "done" : "")} title={todo.task}
        suffix={todo.minutes ? " · " + todo.minutes + "분" : ""} onSave={task => dispatch({type:"EDIT",
          day:todo.parts?.some(part => part.date === today && part.title) ? today : undefined, payload:{id:todo.id,task}})} />
      <TaskDetails todo={todo} />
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


