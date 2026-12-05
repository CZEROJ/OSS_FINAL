import { palette, colorValue } from "../data/taskColors";
import { useContext, useLayoutEffect, useRef, useState } from "react";

import { Icon } from "./ui";
import { useStoredState } from "./useStoredState";
import { useQnetSync } from "./useQnetSync";
import { Context } from "./context/TodoContext";
import { eventOnDate } from "../api/qnet";
import { registrationEvents } from "../../shared/qnetEvents.js";
import { dateKey, todoDate } from "../data/planner";

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
function ColorPalette({ label, value, onChange, recent, textColor = false }) {
  const recentSwatches = recent.flatMap(key => palette.filter(([id]) => id === key));
  function swatch(key, name, hex) {
    return <button key={key} type="button" className="calendar-swatch" data-default={key === "default"}
      aria-label={label + " " + name} aria-pressed={value === key} style={{ "--swatch": hex }} onClick={() => onChange(key)}>
      {textColor && key !== "default" && <span aria-hidden="true">A</span>}
    </button>;
  }
  return <section className="calendar-palette-section">
    {!!recentSwatches.length && <><p>최근 사용</p><div className="calendar-swatches">
      {recentSwatches.map(entry => swatch(...entry))}
    </div></>}
    <p>{label}</p>
    <div className="calendar-swatches" role="group" aria-label={label}>
      {palette.map(entry => swatch(...entry))}
    </div>
  </section>;
}
const dayKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, "0")).join("-");
const toDate = key => new Date(key + "T00:00:00");
const moveDay = (date, offset) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);

export function Calendar({ events, setEvents, initialDate, add }) {
  const today = dateKey(new Date());
  const initial = /^\d{4}-\d{2}-\d{2}$/.test(initialDate) && dayKey(toDate(initialDate)) === initialDate ? initialDate : today;
  const [selected, select] = useState(initial);
  const [month, setMonth] = useState(() => toDate(initial));
  const [view, setView] = useState("월간");
  const { todos: storedTodos, dispatch } = useContext(Context);
  const [cleared] = useStoredState("planner-calendar-cleared-items", { tasks: [], events: [] });
  const todos = storedTodos.filter(todo => !cleared.tasks.includes(todo.id));
  const [editor, setEditor] = useState(null);
  const editorForm = useRef(null);
  const [drafts, setDrafts] = useState([]);
  const [active, setActive] = useState(0);
  const dragStart = useRef(null);
  const [selectedRows, setSelectedRows] = useState(null);
  const [dayColors, setDayColors] = useStoredState("calendar-day-colors", {});
  const [dayColor, setDayColor] = useState("default");
  const [recentColors, setRecentColors] = useStoredState("calendar-recent-colors", { text: [], background: [] });
  useQnetSync(setEvents);
  const [checked, setChecked] = useStoredState("planner-calendar-checked", {});
  const [eventEdits, setEventEdits] = useStoredState("planner-calendar-event-edits", {});
  const entries = registrationEvents(events);
  const all = entries.map(event => ({ ...event, ...eventEdits[event.id] })).filter(event => !event.hidden && !cleared.events.includes(event.id));

  useLayoutEffect(() => {
    if (!editor) return;
    const form = editorForm.current;
    function position() {
      const cell = editor.anchor.getBoundingClientRect();
      form.style.width = Math.min(document.documentElement.clientWidth - 16, Math.max(280, cell.width)) + "px";
      form.style.left = Math.max(0, Math.min(cell.left, document.documentElement.clientWidth - form.offsetWidth)) + "px";
      form.style.top = Math.max(0, Math.min(cell.top - 36, window.innerHeight - form.offsetHeight)) + "px";
    }
    function dismissOutside(event) {
      if (!form.contains(event.target)) setEditor(null);
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(form);
    form.querySelectorAll("textarea")[editor.focusIndex]?.focus({ preventScroll: true });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    document.addEventListener("pointerdown", dismissOutside, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      document.removeEventListener("pointerdown", dismissOutside, true);
    };
  }, [editor]);

  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthLength = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const weekStart = moveDay(toDate(selected), -toDate(selected).getDay());
  const first = view === "주간" ? weekStart : moveDay(monthStart, -monthStart.getDay());
  const days = Array.from({ length: view === "주간" ? 7 : Math.ceil((monthStart.getDay() + monthLength) / 7) * 7 }, (_, i) => moveDay(first, i));
  function choose(date) {
    setEditor(null);
    setMonth(date);
    select(dayKey(date));
  }

  function shift(direction) {
    choose(view === "주간" ? moveDay(toDate(selected), 7 * direction) : new Date(month.getFullYear(), month.getMonth() + direction, 1));
  }

  return <>
    <div className="calendar-tools">
      <div className="calendar-navigation">
        <div className="date-nav">
          <button aria-label="이전 기간" onClick={() => shift(-1)}><Icon name="cal-0" /></button>
          <h2 aria-live="polite">{month.getFullYear()}년 {month.getMonth() + 1}월</h2>
          <button aria-label="다음 기간" onClick={() => shift(1)}><Icon name="cal-1" /></button>
        </div>
        <button className="calendar-tool-icon" aria-label="오늘로 이동" onClick={() => choose(toDate(today))}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M7 3v4m10-4v4M3 9h18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <text x="12" y="17.5" textAnchor="middle" fill="currentColor" fontSize="8" fontWeight="700">{toDate(today).getDate()}</text>
          </svg>
        </button>
        <button className="calendar-tool-icon calendar-print" aria-label="인쇄 또는 PDF로 저장" onClick={() => window.print()}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M6 3h8l4 4v14H6z M14 3v5h4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <text x="12" y="16" textAnchor="middle" fill="currentColor" fontSize="5.5" fontWeight="800">PDF</text>
          </svg>
        </button>
      </div>
      <button type="button" className="calendar-view-toggle" role="switch" aria-label="주간 보기"
        aria-checked={view === "주간"} onClick={() => { setView(view === "월간" ? "주간" : "월간"); setEditor(null); }}>
        <span aria-hidden="true">월간</span><span aria-hidden="true">주간</span>
      </button>
    </div>
    <section className="card calendar-board" aria-label="일정 달력">
      <div className="calendar-sheet">
        <div className="weekday-grid">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
        <div className={view === "주간" ? "days-grid week" : "days-grid"}>{days.map(date => {
          const key = dayKey(date);
          const tasks = todos.filter(todo => !todo.backlog && todoDate(todo) === key);
          const deadlines = todos.filter(todo => todo.date !== null && todo.dueDate === key);
          const scheduled = [
            ...todos.filter(todo => todo.backlog && todo.date !== null).flatMap(todo => (todo.parts || []).filter(part => part.date === key).map((part, i) => ({
              id: "part-" + todo.id + "-" + i, taskId: todo.id, partIndex: i, minutes: part.minutes, color: todo.color, text: part.title || todo.task, time: part.minutes + "분", done: part.done,
            }))),
            ...all.filter(item => eventOnDate(item, key)).map(item => ({
              id: "event-" + item.id, text: item.title, color: item.color, time: item.time, done: checked[item.id], event: item,
            })),
          ];
          const editing = editor?.date === key;
          const draft = drafts[active];
          const rows = [...scheduled.map(item => ({ ...item, task: item.text, isCompleted: !!item.done })), ...tasks];
          function updateDraft(fields, index = active) {
            setDrafts(previous => previous.map((item, row) => {
              if (row === index) return { ...item, ...fields, changed: true };
              if (item.taskId != null && item.taskId === previous[index]?.taskId && fields.task !== undefined) {
                return { ...item, task: fields.task, changed: true };
              }
              return item;
            }));
          }
          function edit(event, todo) {
            select(key);
            const focusIndex = todo ? rows.findIndex(item => item.id === todo.id) : rows.length;
            setDrafts([...rows, { task: "", color: "default" }]);
            setActive(focusIndex);
            dragStart.current = null;
            setSelectedRows(null);
            setDayColor(dayColors[key] || "default");
            const anchor = event.currentTarget.closest(".calendar-cell");
            const trigger = event.target.closest("button") ?? anchor.querySelector(".cell-add");
            setEditor({
              date: key, anchor, trigger, focusIndex, originalIds: tasks.map(item => item.id), scheduled,
            });
          }
          function closeEditor() {
            setEditor(null);
            editor.trigger.focus({ preventScroll: true });
          }
          function save(event) {
            event.preventDefault();
            for (const original of [...editor.scheduled].reverse()) {
              const row = drafts.find(item => item.id === original.id);
              const title = row?.task.trim();
              if (title && !row.changed) continue;
              if (original.event) {
                const fields = title ? { title, time: row.time || "", color: row.color } : { hidden: true };
                const id = original.event.id;
                if (original.event.source === "qnet") setEventEdits(previous => ({ ...previous, [id]: fields }));
                else setEvents(previous => title ? previous.map(item => item.id === id ? { ...item, ...fields } : item) : previous.filter(item => item.id !== id));
                if (title) setChecked(previous => ({ ...previous, [id]: row.isCompleted }));
              } else if (!title) {
                dispatch({ type: "DELETE", payload: original.taskId });
              } else {
                dispatch({ type: "EDIT_PART", id: original.taskId, day: key, index: original.partIndex,
                  minutes: Number(row?.minutes), title, color: row?.color, done: row?.isCompleted });
              }
            }
            for (const id of editor.originalIds) {
              if (!drafts.some(item => item.id === id)) dispatch({ type: "DELETE", payload: id });
            }
            if (dayColor !== (dayColors[key] || "default")) setDayColors(previous => ({ ...previous, [key]: dayColor }));
            for (const item of drafts) {
              if (item.event || item.taskId != null) continue;
              const task = item.task.trim();
              if (item.id && task) {
                dispatch({ type: "EDIT", payload: { id: item.id, task, date: item.date, color: item.color } });
              } else if (item.id) {
                dispatch({ type: "DELETE", payload: item.id });
              } else if (task) {
                add(task, { date: key, color: item.color });
              }
            }
            setRecentColors(previous => {
              const remember = (key, value) => value === "default" ? previous[key] : [value, ...previous[key].filter(item => item !== value)].slice(0, 5);
              return { text: remember("text", draft?.color || "default"), background: remember("background", dayColor) };
            });
            closeEditor();
          }
          return <div key={key} data-tint={dayColors[key]} style={{ "--cell-tint": colorValue(dayColors[key]) || undefined }} data-selected={selected === key} className={`calendar-cell ${date.getMonth() !== month.getMonth() ? "outside" : ""}`}
            onClick={e => { if (e.target === e.currentTarget) select(key); }}
            onDoubleClick={e => { if (e.target === e.currentTarget) edit(e); }}>
            <button className="cell-add" aria-label={key + " 할 일 추가"} aria-expanded={editing} aria-current={key === today ? "date" : undefined} onClick={e => edit(e)}><b>{date.getDate()}</b><span aria-hidden="true">＋</span></button>
            {deadlines.map(todo => <div className="calendar-task-block calendar-deadline" key={todo.id}>
              <span>{todo.task}</span><strong>마감</strong>
            </div>)}
            {editing && <form ref={editorForm} className="cell-editor" role="dialog" aria-labelledby="calendar-editor-date" onSubmit={save} onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); closeEditor(); } }}>
              <header className="cell-editor-header">
                <strong id="calendar-editor-date">{new Intl.DateTimeFormat("ko-KR", { dateStyle: "long" }).format(date)}</strong>
                <button type="submit" aria-label="저장">✓</button>
              </header>
              <ol className="cell-editor-paper"
                onPointerDown={event => {
                  if (event.target.closest("input") || event.button !== 0 || event.pointerType !== "mouse") return;
                  const row = event.target.closest("li");
                  dragStart.current = row ? Number(row.dataset.row) : null;
                  setSelectedRows(null);
                  if (row) {
                    const input = row.querySelector("textarea");
                    input.focus({ preventScroll: true });
                    input.setPointerCapture(event.pointerId);
                  }
                }}
                onPointerMove={event => {
                  if (event.buttons !== 1 || dragStart.current === null) return;
                  const row = document.elementFromPoint(event.clientX, event.clientY)?.closest(".cell-editor-paper li");
                  if (!row) return;
                  const end = Number(row.dataset.row);
                  const start = dragStart.current;
                  if (end !== start) {
                    window.getSelection()?.removeAllRanges();
                    setSelectedRows([Math.min(start, end), Math.max(start, end)]);
                  } else {
                    setSelectedRows(null);
                  }
                }}
                onPointerUp={() => { dragStart.current = null; }}
                onPointerCancel={() => { dragStart.current = null; }}
                onDragStart={event => event.preventDefault()}
                onKeyDownCapture={event => {
                  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a" && drafts.length > 1) {
                    event.preventDefault();
                    setSelectedRows([0, drafts.length - 1]);
                    return;
                  }
                  if (!selectedRows || event.nativeEvent.isComposing || !["Backspace", "Delete"].includes(event.key)) return;
                  event.preventDefault();
                  const [first, last] = selectedRows;
                  setDrafts(previous => {
                    const remaining = previous.filter((_, index) => index < first || index > last);
                    return remaining.length ? remaining : [{ task: "", color: "default" }];
                  });
                  const next = Math.min(first, Math.max(0, drafts.length - (last - first + 1) - 1));
                  setActive(next);
                  setSelectedRows(null);
                  requestAnimationFrame(() => editorForm.current?.querySelectorAll("textarea")[next]?.focus());
                }}
                onClick={event => {
                if (event.target === event.currentTarget) event.currentTarget.querySelector("li:last-child textarea")?.focus();
              }}>
                {drafts.map((item, index) => <li key={item.id ?? index} data-row={index} data-selected={!!selectedRows && index >= selectedRows[0] && index <= selectedRows[1]}>
                  <div className="calendar-text-line"><textarea aria-label={`할 일 ${index + 1}`} rows={Math.max(1, item.task.split("\n").length)}
                    value={item.task} className={item.isCompleted ? "done" : ""} style={{ color: colorValue(item.color) || undefined }}
                    onFocus={() => setActive(index)}
                    onChange={e => updateDraft({ task: e.target.value }, index)}
                    onKeyDown={e => {
                      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      if (!item.task.trim()) return;
                      const next = editorForm.current.querySelectorAll("textarea")[index + 1];
                      if (next) next.focus();
                      else {
                        setDrafts(previous => [...previous, { task: "", color: "default" }]);
                        requestAnimationFrame(() => editorForm.current?.querySelectorAll("textarea")[index + 1]?.focus());
                      }
                    }} />
                  {item.event && <input aria-label="일정 시각" placeholder="시각" value={item.time || ""} onChange={e => updateDraft({ time: e.target.value }, index)} />}
                  {item.taskId != null && <label><input aria-label="배정 시간" type="number" min="1" required value={item.minutes} onChange={e => updateDraft({ minutes: e.target.value }, index)} />분</label>}
                  </div>
                </li>)}
              </ol>
              <div className="cell-editor-controls">
              <button type="button" className="calendar-completion" aria-label={`할 일 ${active + 1} 완료 상태 변경`}
                disabled={!draft?.id} aria-pressed={Boolean(draft?.isCompleted)}
                onClick={() => { if (!draft.event && draft.taskId == null) dispatch({ type: "TOGGLE", payload: draft.id }); updateDraft({ isCompleted: !draft.isCompleted }); }}>✓</button>
              <details className="calendar-palette">
                <summary aria-label="색상 선택">🎨</summary>
                <div className="calendar-palette-panel">
                  <ColorPalette label="텍스트 색상" value={draft?.color || "default"} onChange={color => updateDraft({ color })} recent={recentColors.text} textColor />
                  <ColorPalette label="배경 색상" value={dayColor} onChange={setDayColor} recent={recentColors.background} />
                </div>
              </details>
              </div>
            </form>}
            {rows.length > 0 && <ol className="calendar-cell-tasks">
              {rows.map(item => <li key={item.id}>
                <div className="calendar-task-block" style={{ "--task-color": colorValue(item.color) || undefined }}>
                  {item.event && item.event.category !== "강의" && <input type="checkbox" aria-label={item.task + " 완료"} checked={!!item.done} onChange={e => {
                    const complete = e.target.checked;
                    setChecked(previous => ({ ...previous, [item.event.id]: complete }));
                  }} />}
                  <button type="button" className="scheduled-title" onClick={e => { if (e.detail === 0) edit(e, item); else select(key); }}
                    onDoubleClick={e => edit(e, item)} aria-description={item.event?.detail}>
                    <ScheduledLabel item={{ text: item.task, done: item.isCompleted, time: item.time }} />
                  </button>
                </div>
              </li>)}
            </ol>}
          </div>;
        })}</div>
      </div>
    </section>
  </>;
}

export { Exams } from "./Exams";
export { Stats } from "./Stats";

function ScheduledLabel({ item }) {
  return <span className="scheduled-label"><span className={item.done ? "done" : ""}>{item.text}</span>
    {item.time && <small>{item.time}</small>}
  </span>;
}
