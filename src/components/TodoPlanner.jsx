import { useContext, useId, useState } from "react";
import { Context } from "./context/TodoContext";
import { Icon, Segments } from "./ui";
import { rankTodos } from "../utils/todoPriority";

const filters = ["전체", "진행중", "완료"];
const formatScore = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });

function PriorityDetails({ scores }) {
  const { importance, urgency, duration, remainingDays, estimatedMinutes } = scores;
  const deadline = remainingDays === null ? "유효한 마감일 없음"
    : remainingDays < 0 ? "기한 초과"
    : remainingDays === 0 ? "오늘 마감"
    : `${remainingDays}일 남음`;
  const estimate = estimatedMinutes === null ? "유효한 소요 시간 없음" : `${estimatedMinutes}분`;

  return <small>
    중요도 {formatScore.format(importance)}점 × 50% · 긴급도 {urgency}점 × 40% ({deadline}) · 소요 시간 {formatScore.format(duration)}점 × 10% ({estimate})
  </small>;
}

export function TodoPlanner() {
  return <div className="todo-grid"><TodoPanel /><TodoPanel ranked /></div>;
}

function TodoForm({ todo, onSave, onCancel }) {
  const priorityId = useId();
  const [input, setInput] = useState(todo?.task ?? "");
  const [priority, setPriority] = useState(todo?.priority ?? 85);
  const [dueDate, setDueDate] = useState(todo?.dueDate ?? "");
  const [estimatedTime, setEstimatedTime] = useState(todo?.estimatedTime ?? "");

  function submit(event) {
    event.preventDefault();
    const task = input.trim();
    if (!task) return;
    onSave({
      task,
      priority,
      dueDate: dueDate || null,
      estimatedTime: estimatedTime === "" ? null : Number(estimatedTime),
    });
    if (!todo) {
      setInput("");
      setDueDate("");
      setEstimatedTime("");
    }
  }

  return (
    <form className="task-form" onSubmit={submit}>
      <input aria-label={todo ? "할 일 제목 수정" : "새로운 할 일"} placeholder="새로운 할 일을 입력하세요..." value={input} onChange={event => setInput(event.target.value)} required />
      <div className="task-details">
        <label>마감일 (선택)<input type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></label>
        <label>예상 소요 시간(분, 선택)<input type="number" min="1" step="1" value={estimatedTime} onChange={event => setEstimatedTime(event.target.value)} /></label>
      </div>
      <div className="priority-control">
        <label htmlFor={priorityId}>중요도</label><small>0</small>
        <input id={priorityId} type="range" min="0" max="100" value={priority} style={{ "--priority": `${priority}%` }} onChange={event => setPriority(event.target.valueAsNumber)} />
        <small>100</small>
        <input type="number" aria-label="중요도 점수" min="0" max="100" value={priority} onChange={event => setPriority(Math.min(100, Math.max(0, Number(event.target.value))))} />
        <button className="primary" type="submit">{todo ? "저장" : "추가"}</button>
      </div>
      {todo && <button className="soft task-edit-cancel" type="button" onClick={onCancel}>수정 취소</button>}
    </form>
  );
}

function TodoPanel({ ranked = false }) {
  const { todos, dispatch } = useContext(Context);
  const [filter, setFilter] = useState(filters[0]);
  const [editingId, setEditingId] = useState(null);
  const pending = todos.filter(todo => !todo.isCompleted).length;
  const visible = todos.filter(todo => filter === filters[0] || Boolean(todo.isCompleted) === (filter === filters[2]));
  const rows = ranked ? rankTodos(visible) : visible.map(todo => ({ todo }));

  function add(fields) {
    dispatch({ type: "ADD", payload: { id: crypto.randomUUID(), ...fields, isCompleted: false } });
  }

  function update(id, fields) {
    dispatch({ type: "UPDATE", payload: { id, ...fields } });
    setEditingId(null);
  }

  return (
    <section className="card todo-panel">
      <div className="panel-heading">
        <div>
          <h1>{ranked ? "스마트 우선순위 정렬" : "내 할 일 목록"}</h1>
          <p>{ranked ? "중요도, 마감일, 예상 소요 시간으로 계산한 실행 순서" : "직접 등록한 할 일 및 기본 설정 순서"}</p>
        </div>
        <span className={`pill ${ranked ? "purple" : ""}`}>{ranked && <Icon name="todo-8" />}{ranked ? "스마트 분석" : "기본 정렬"}</span>
      </div>
      {ranked ? <div className="analysis-banner"><span>중요도 50% · 긴급도 40% · 소요 시간 10%</span></div> :
        <TodoForm onSave={add} />}
      <ul className={`task-list ${ranked ? "ranked" : ""}`}>
        {rows.map(({ todo, scores }, index) => <li key={todo.id} className="task-row">
          <div className="task-row-main">
            {ranked && <span className="rank">{index + 1}</span>}
            <label className="task-label">
              <input type="checkbox" checked={todo.isCompleted} onChange={() => dispatch({ type: "TOGGLE", payload: todo.id })} />
              <span>
                <span className={todo.isCompleted ? "done" : ""}>{todo.task}</span>
                {todo.dueDate && <small>마감일 {todo.dueDate}</small>}
                {todo.estimatedTime != null && <small>예상 소요 시간 {todo.estimatedTime}분</small>}
                {ranked && <PriorityDetails scores={scores} />}
              </span>
            </label>
            <span className="pill purple">{ranked ? `${formatScore.format(scores.total)}점` : todo.priority ?? 85}</span>
            {!ranked && <button className="soft task-edit" type="button" aria-label={todo.task + " 수정"} aria-expanded={editingId === todo.id} onClick={() => setEditingId(editingId === todo.id ? null : todo.id)}>수정</button>}
            <button className="delete" aria-label={`${todo.task} 삭제`} onClick={() => dispatch({ type: "DELETE", payload: todo.id })}>삭제</button>
          </div>
          {!ranked && editingId === todo.id && <TodoForm todo={todo} onSave={fields => update(todo.id, fields)} onCancel={() => setEditingId(null)} />}
        </li>)}
        {!visible.length && <li className="empty">표시할 할 일이 없습니다.</li>}
      </ul>
      <footer className="task-footer">
        <Segments label={ranked ? "스마트 우선순위 필터" : "할 일 필터"} options={filters} selected={filter} onChange={setFilter} />
        <p>남은 할 일: {pending}개</p>
      </footer>
    </section>
  );
}
