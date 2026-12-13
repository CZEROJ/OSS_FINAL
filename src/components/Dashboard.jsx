import { WeeklyTitleForm } from "./EditableTitle";
import { useContext, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Context } from "./context/TodoContext";
import { scheduledDates, weekTasks, weekTaskDone, weekTaskTitle } from "../data/weekTasks";
import { dateKey, formatTodoDate } from "../data/planner";
import { sortTodoRows } from "../data/todoOrder";
import { weekLabel } from "../data/stats";
import { DeleteTaskButton } from "./DeleteTaskButton";
import { ImportancePicker } from "./ImportancePicker";
import { QuickAddOptions, TaskDetails } from "./QuickAddOptions";
import { WeekDatePicker } from "./WeekDatePicker";
import { TodoOrderGrip, TodoSort } from "./TodoOrderControls";
import { useTodoReorder } from "./useTodoReorder";
import { WeekMoveSheet } from "./WeekMoveSheet";
import { DeadlineCard, WeeklyAssignments } from "./LearningPages";
import "./Dashboard.css";

const weekdays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const shortDate = date => date.slice(5).replace("-", ".");

function WeekTask({ todo, day, checked, dispatch, date, all = false, today, dateLabel, reorder, orderIds, dates, rows, index, transfer, onHover, insertBefore }) {
  const title = all ? todo.task : weekTaskTitle(todo, date);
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
  const canReorder = all && Boolean(orderIds) && !checked;
  if (draft !== null) return <WeeklyTitleForm initialTitle={draft} onCancel={() => setDraft(null)} onSave={task => {
    dispatch({ type:"EDIT", all, day:day && todo.parts?.some(p => p.date === day && p.title) ? day : undefined, payload:{id:todo.id,task} });
    setDraft(null);
  }} />;
  const importanceButton = <ImportancePicker value={todo.importance} taskTitle={title}
    onChange={value => dispatch({ type: "SET_IMPORTANCE", id: todo.id, value })} />;
  const deleteButton = <DeleteTaskButton label={title + (day ? " 이 날짜에서 삭제" : " 삭제")}
    onClick={() => dispatch({ type: "DELETE", payload: todo.id, day })} />;
  return <div className="week-task" data-task-id={todo.id}
    {...(all ? reorder.rowProps(todo.id, canReorder) : { "data-lifted": !!lift, "data-insert": insertBefore && !lift })}>
    {lift && <div aria-hidden="true" className="week-task-flight" style={lift}><span>⠿</span>{title}</div>}
    {all ? <TodoOrderGrip title={title} enabled={canReorder}
      handlers={canReorder ? reorder.handlers(todo.id, orderIds) : undefined} />
      : <button className="week-grip" aria-label={title + " 위치 변경"} title="드래그 또는 방향키로 이동 · Ctrl/Option으로 복사"
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = e.currentTarget.closest(".week-task").getBoundingClientRect();
        gesture.current = {pointer:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),
          offsetX:e.clientX-rect.left,offsetY:e.clientY-rect.top,width:rect.width};
      }} onPointerMove={track} onPointerUp={end} onLostPointerCapture={end} onPointerCancel={end}
      onContextMenu={e => e.preventDefault()} onKeyDown={keyMove}>⠿</button>}

    <input type="checkbox" aria-label={title + " 완료"} checked={checked}
      onChange={() => dispatch({ type: "TOGGLE", payload: todo.id, day })} />
    <button type="button" className="title-preview-trigger week-task-title" onClick={() => setDraft(title)}>
      {title}
    </button>
    {all && <TaskDetails todo={todo} />}
    {all ? <div className="all-todo-actions">
      {importanceButton}
      <WeekDatePicker today={today} value={date} label={dateLabel} taskTitle={title} allowClear
        onSelect={date => dispatch({ type: "SET_DATE", id: todo.id, date })} />
      <span className="all-todo-action-divider" aria-hidden="true" />
      {deleteButton}
    </div> : <div className="importance-actions">{importanceButton}{deleteButton}</div>}
  </div>;
}

export function Dashboard({ today, dates, week, setWeek, agentChanges, all = false, sortMode, setSortMode, learningDraft }) {
  const titleInputId = all ? "home-task-title" : "weekly-task-title";
  const [assignmentsOnly,setAssignmentsOnly] = useState(() => window.location.hash === "#assignments");
  const { todos, dispatch, assignments } = useContext(Context);
  const [weekday, setWeekday] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [options, setOptions] = useState(() => learningDraft ? {note:learningDraft.url} : {});
  const date = all ? selectedDate : dates[weekday] ?? (dates.includes(today) ? today : dates[0]);
  const [title, setTitle] = useState(() => learningDraft ? learningDraft.title + " 살펴보기" : "");
  const reorder = useTodoReorder(dispatch);
  const [hover, setHover] = useState(null);
  function transfer(id, from, to, before, copy) {
    dispatch({ type: "TRANSFER_WEEK_TASK", id, from, to, before, copyId: copy ? crypto.randomUUID() : undefined });
  }
  const allRows = all ? sortTodoRows(todos, sortMode, { date: todo => scheduledDates(todo)[0] }) : [];
  const allOrderIds = sortMode === "manual" ? allRows.filter(todo => !todo.isCompleted).map(todo => todo.id) : null;

  function chooseDate(date) {
    if (all) {
      setSelectedDate(date);
      return;
    }
    setWeekday(dates.indexOf(date));
  }

  function add(event) {
    event.preventDefault();
    if (!title.trim()) return;
    dispatch({ type: "ADD", payload: { ...options, id: crypto.randomUUID(), task: title.trim(), date, isCompleted: false } });
    setTitle("");
    setOptions({});
    if (all) setSelectedDate(null);
    event.currentTarget.elements.task.focus();
  }

  const content = <>
    {!all && <nav className="week-switch" aria-label="주 선택">
      <div className="week-period-controls">
      <button aria-label="이전 주" onClick={() => setWeek(w => w - 1)}>‹</button>
      <span className="week-switch-period" aria-live="polite"><strong>{weekLabel(week)}</strong><span>{dates[0].slice(0, 4)} · {shortDate(dates[0])} – {shortDate(dates[6])}</span></span>
      <button aria-label="다음 주" onClick={() => setWeek(w => w + 1)}>›</button>
      </div>
      <label className="assignment-filter"><input type="checkbox" role="switch" checked={assignmentsOnly} onChange={e => setAssignmentsOnly(e.target.checked)} />이번주 과제 일정</label>
    </nav>}
    {!all && <>
      <WeeklyAssignments dates={dates} today={today} visible={assignmentsOnly} />
    </>}
    {(all || !assignmentsOnly) && <div className={all ? "week-grid all-todo-grid" : "week-grid"}>
      <form className="weekly-entry" onSubmit={add}>
        <h2><label htmlFor={titleInputId}>할 일 입력</label></h2>
        <div className="weekly-entry-line">
          <input id={titleInputId} name="task" placeholder="어떤 일을 할까요?" value={title} onChange={e => setTitle(e.target.value)} required />
        </div>
        <div className="weekly-entry-actions">
          <QuickAddOptions values={options} onChange={(key, value) => setOptions(previous => ({ ...previous, [key]: value }))} >
            <WeekDatePicker today={today} value={date} onSelect={chooseDate} weekDates={all ? undefined : dates} allowClear={all} calendarStyle />
          </QuickAddOptions>
          <button type="submit" className="weekly-submit" disabled={!title.trim()}>할 일 추가</button>
        </div>
      </form>
      {all ? <section className="week-day" aria-label="전체 할 일">
        <div className="all-todo-sort"><TodoSort value={sortMode} onChange={setSortMode} allowDate /></div>
        <div className="week-lines" data-todo-order-list>
          {reorder.preview && createPortal(<div aria-hidden="true" className="week-task-flight" data-order-flight="" style={reorder.preview.style}>
            <span>⠿</span>{allRows.find(todo => todo.id === reorder.preview.id)?.task}
          </div>,document.querySelector(".app"))}
          {allRows.map(todo => {
            const assigned = scheduledDates(todo);
            return <WeekTask key={todo.id} all today={today} todo={todo} date={assigned[0] ?? null}
              dateLabel={assigned.map(formatTodoDate).join(", ") || "날짜 미지정"} checked={!!todo.isCompleted} dispatch={dispatch}
              reorder={reorder} orderIds={allOrderIds} />;
          })}
          {!todos.length && <p className="all-todo-empty muted">등록된 할 일이 없습니다.</p>}
        </div>
      </section> : dates.map((date, i) => {
        const done = todo => weekTaskDone(todo, date);
        const rows = weekTasks(todos, date);
        const deadlines = assignments.filter(item => dateKey(new Date(item.due)) === date);
        return <section className="week-day" key={date} aria-label={date + " 할 일"}
          data-date={date} data-drag-over={hover?.to === date}>
          <h2><span className="week-day-label"><span aria-current={date === today ? "date" : undefined}>{weekdays[i]}</span>{date === today && <span className="week-today-label">오늘</span>}</span><time dateTime={date}>{shortDate(date)}</time></h2>
          <div className="week-lines">
            {deadlines.map(item => <DeadlineCard key={item.id} item={item} />)}
            {rows.map((todo, index) =>
            <WeekTask key={todo.id} todo={todo} day={todo.backlog && Array.isArray(todo.parts) ? date : undefined}
              checked={done(todo)} dispatch={dispatch} dates={dates} date={date} rows={rows} index={index}
              transfer={transfer} onHover={setHover} insertBefore={hover?.to === date && hover.before === String(todo.id)} />)}</div>
        </section>;
      })}
    </div>}
  </>;

  if (all) return <section className="weekly-sheet" aria-label="전체 보기">{content}</section>;
  return <WeekMoveSheet todos={todos} week={dates[0]} changes={agentChanges}>{content}</WeekMoveSheet>;
}
