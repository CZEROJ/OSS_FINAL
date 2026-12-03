import { useContext, useRef, useState } from "react";
import { Context } from "./context/TodoContext";
import { weekTasks, weekTaskTitle } from "../data/weekTasks";
import { WeekMoveSheet } from "./WeekMoveSheet";
import "./Dashboard.css";

const weekdays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const koreanDays = ["월", "화", "수", "목", "금", "토", "일"];
const shortDate = date => date.slice(5).replace("-", ".");

function WeekTask({ todo, day, checked, dispatch, dates, date, rows, index, transfer, onHover, insertBefore }) {
  const title = weekTaskTitle(todo, date);
  const [draft, setDraft] = useState(null);
  const [lift, setLift] = useState(null);
  const gesture = useRef(null);
  function pointerTarget(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const to = el?.closest(".week-day")?.dataset.date;
    const before = el?.closest("[data-task-id]")?.dataset.taskId;
    return { to, before };
  }
  function track(e) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    if (!g.active) {
      if (Math.hypot(e.clientX-g.x, e.clientY-g.y) < 6) return;
      g.active = true;
      g.copy = e.pointerType === "touch" && performance.now()-g.start >= 500;
    }
    if (e.clientY < 40) window.scrollBy(0,-20);
    if (e.clientY > window.innerHeight-40) window.scrollBy(0,20);
    setLift({left:e.clientX-g.offsetX, top:e.clientY-g.offsetY, width:g.width});
    onHover(pointerTarget(e));
  }
  function end(e) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    gesture.current = null;
    setLift(null);
    onHover(null);
    if (g.active && e.type === "pointerup") {
      const {to,before} = pointerTarget(e);
      if (to) transfer(todo.id,date,to,before,g.copy || e.ctrlKey || e.altKey);
    }
  }
  function keyMove(e) {
    if (!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const copy = e.ctrlKey || e.altKey;
    if (e.key === "ArrowUp" && index > 0) transfer(todo.id,date,date,rows[index-1].id,copy);
    if (e.key === "ArrowDown" && index < rows.length-1) transfer(todo.id,date,date,rows[index+2]?.id,copy);
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const to = dates[dates.indexOf(date) + (e.key === "ArrowLeft" ? -1 : 1)];
      if (to) transfer(todo.id,date,to,undefined,copy);
    }
  }
  if (draft !== null) return <form className="week-task-edit" onSubmit={event => {
    event.preventDefault();
    if (!draft.trim()) return;
    dispatch({ type: "EDIT", day: todo.parts?.some(p => p.date === day && p.title) ? day : undefined, payload: { id: todo.id, task: draft.trim() } });
    setDraft(null);
  }}>
    <input aria-label="할 일 제목 수정" autoFocus value={draft} onFocus={e => e.target.select()}
      onChange={e => setDraft(e.target.value)} onKeyDown={e => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) setDraft(null);
      }} />
    <button disabled={!draft.trim()}>저장</button>
    <button type="button" onClick={() => setDraft(null)}>취소</button>
  </form>;
  return <div className="week-task" data-task-id={todo.id} data-lifted={!!lift} data-insert={insertBefore && !lift}>
    {lift && <div aria-hidden="true" className="week-task-flight" style={lift}><span>⠿</span>{title}</div>}
    <button className="week-grip" aria-label={title + " 위치 변경"} title="드래그 또는 방향키로 이동 · Ctrl/Option으로 복사"
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = e.currentTarget.closest(".week-task").getBoundingClientRect();
        gesture.current = {pointer:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),
          offsetX:e.clientX-rect.left,offsetY:e.clientY-rect.top,width:rect.width};
      }} onPointerMove={track} onPointerUp={end} onLostPointerCapture={end} onPointerCancel={end}
      onContextMenu={e => e.preventDefault()} onKeyDown={keyMove}>⠿</button>
    <input type="checkbox" aria-label={title + " 완료"} checked={checked}
      onChange={() => dispatch({ type: "TOGGLE", payload: todo.id, day })} />
    <button className="week-task-title" aria-label={title + " 수정"} onClick={() => setDraft(title)}>{title}</button>
    <button className="week-task-delete" aria-label={title + (day ? " 이 날짜에서 삭제" : " 삭제")}
      onClick={() => dispatch({ type: "DELETE", payload: todo.id, day })}>삭제</button>
  </div>;
}

export function Dashboard({ today, dates, setWeek, agentChanges }) {
  const { todos, dispatch } = useContext(Context);
  const [weekday, setWeekday] = useState(() => (new Date(today).getUTCDay() + 6) % 7);
  const [title, setTitle] = useState("");
  const [hover, setHover] = useState(null);
  function transfer(id, from, to, before, copy) {
    dispatch({ type: "TRANSFER_WEEK_TASK", id, from, to, before, copyId: copy ? crypto.randomUUID() : undefined });
  }

  function add(event) {
    event.preventDefault();
    if (!title.trim()) return;
    dispatch({ type: "ADD", payload: { id: crypto.randomUUID(), task: title.trim(), date: dates[weekday], isCompleted: false } });
    setTitle("");
    event.currentTarget.elements.task.focus();
  }

  return <WeekMoveSheet todos={todos} week={dates[0]} changes={agentChanges}>
    <nav className="week-switch" aria-label="주 선택">
      <button aria-label="이전 주" onClick={() => setWeek(w => w - 1)}>‹</button>
      <span>{dates[0].slice(0, 4)} · {shortDate(dates[0])} – {shortDate(dates[6])}</span>
      <button aria-label="다음 주" onClick={() => setWeek(w => w + 1)}>›</button>
    </nav>
    <div className="week-grid">
      <form className="weekly-entry" onSubmit={add}>
        <h2><label htmlFor="weekly-task-title">할 일 입력</label></h2>
        <input id="weekly-task-title" name="task" placeholder="어떤 일을 할까요?" value={title} onChange={e => setTitle(e.target.value)} required />
        <div className="weekly-entry-actions">
        <label className="weekly-date-icon" title={dates[weekday] + " · " + koreanDays[weekday] + "요일"}>
          <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32">
            <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <rect x="4" y="6" width="24" height="23" rx="4" />
              <path d="M10 3.5v5M22 3.5v5M4 12h24" />
            </g>
            <text x="16" y="25" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="700">{Number(dates[weekday].slice(-2))}</text>
          </svg>
          <select aria-label="할 일 날짜 선택" value={weekday} onChange={e => setWeekday(Number(e.target.value))}>
            {dates.map((date, i) => <option key={date} value={i}>{koreanDays[i]}요일 · {shortDate(date)}</option>)}
          </select>
        </label>
        <button className="primary" disabled={!title.trim()}>추가</button>
        </div>
      </form>
      {dates.map((date, i) => <section className="week-day" key={date} aria-label={date + " 할 일"}
        data-date={date} data-drag-over={hover?.to === date}>
        <h2><span aria-current={date === today ? "date" : undefined}>{weekdays[i]}</span><time dateTime={date}>{shortDate(date)}</time></h2>
        <div className="week-lines">{weekTasks(todos,date).map((todo,index,rows) => {
          const split = todo.backlog && Array.isArray(todo.parts);
          const parts = split ? todo.parts.filter(part => part.date === date) : [];
          const checked = split ? parts.every(part => part.done) : !!todo.isCompleted;
          return <WeekTask key={todo.id} todo={todo} day={split ? date : undefined} checked={checked} dispatch={dispatch}
            dates={dates} date={date} rows={rows} index={index} transfer={transfer} onHover={setHover}
            insertBefore={hover?.to === date && hover.before === String(todo.id)} />;
        })}</div>
      </section>)}
    </div>
  </WeekMoveSheet>;
}
