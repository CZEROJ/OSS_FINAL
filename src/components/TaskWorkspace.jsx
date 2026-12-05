import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TodoPlanner } from "./TodoPlanner";

import "./TaskWorkspace.css";
import { arrangeBlocks } from "../data/dayPlan";

const clock = minutes => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, "0")).join(":");
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const accentColors = ["var(--plan-charcoal)", "var(--plan-pearl)", "var(--brand-accent)", "var(--github-grass-light)"];
function blockColor(todo) {
  const hash = Array.from(String(todo.id)).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  return accentColors[hash % accentColors.length];
}

export function TaskWorkspace({ today, todaysTodos, filter, setFilter, saved, setSaved, sortMode, setSortMode }) {

  const [editor, setEditor] = useState(null);
  const [error, setError] = useState("");
  const scroll = useRef(null);
  const grid = useRef(null);
  const draggedBlock = useRef(null);
  const addButton = useRef(null);
  const panel = useRef(null);
  const editorOpen = editor?.day === today;
  useLayoutEffect(() => {
    if (!editorOpen) return;
    const dialog = panel.current;
    dialog.showModal();
    function position() {
      const anchor = addButton.current.getBoundingClientRect();
      dialog.style.left = clamp(anchor.right - dialog.offsetWidth, 8, window.innerWidth - dialog.offsetWidth - 8) + "px";
      dialog.style.top = clamp(anchor.bottom + 6, 8, window.innerHeight - dialog.offsetHeight - 8) + "px";
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(dialog);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      dialog.close();
    };
  }, [editorOpen]);
  const tasks = new Map(todaysTodos.map(todo => [String(todo.id), todo]));
  const blocks = saved.filter(b => b.day === today && tasks.has(b.task));
  const { placed } = arrangeBlocks(blocks);
  useEffect(() => { scroll.current.scrollTop = Math.max(0, new Date().getHours() - 1) * 64; }, [today]);
  useEffect(() => {
    function outsideDrop(event) {
      const id = draggedBlock.current;
      if (id === null || grid.current?.contains(event.target) || !event.dataTransfer.types.includes("planner-block")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (event.type === "drop" && event.dataTransfer.getData("planner-block") === String(id)) {
        draggedBlock.current = null;
        setSaved(list => list.filter(block => block.id !== id));
        setEditor(current => current?.id === id ? null : current);
      }
    }
    document.addEventListener("dragover", outsideDrop);
    document.addEventListener("drop", outsideDrop);
    return () => {
      document.removeEventListener("dragover", outsideDrop);
      document.removeEventListener("drop", outsideDrop);
    };
  }, [setSaved]);
  const at = y => clamp(Math.floor((y - grid.current.getBoundingClientRect().top) / 16) * 15, 0, 1425);
  function edit(block) {
    setError("");
    setEditor(block);
  }
  function fresh(start, task = String(todaysTodos[0]?.id ?? "")) {
    return { day: today, task, start, end: Math.min(start + 30, 1440) };
  }
  function save(block) {
    if (!tasks.has(block.task) || block.day !== today || !Number.isInteger(block.start) || !Number.isInteger(block.end) || !(block.end > block.start)) {
      setError("할 일과 시작 시간 이후의 종료 시간을 선택하세요.");
      return;
    }
    const next = { ...block, id: block.id || crypto.randomUUID() };
    setSaved(list => [...list.filter(item => item.id !== next.id), next]);
    edit(null);
  }
  function drop(e) {
    e.preventDefault();
    const start = at(e.clientY);
    const existing = blocks.find(b => b.id === e.dataTransfer.getData("planner-block"));
    if (existing) {
      const length = existing.end - existing.start;
      const moved = Math.min(start, 1440 - length);
      save({ ...existing, start: moved, end: moved + length });
    } else {
      const task = e.dataTransfer.getData("planner-task");
      if (tasks.has(task)) save(fresh(start, task));
    }
  }
  return <div className="task-workspace-layout">
    <TodoPlanner sortMode={sortMode} setSortMode={setSortMode} today={today} todos={todaysTodos} filter={filter} setFilter={setFilter} />
    <section className="day-plan" aria-label="하루 시간표">
      <header><h2><time className="plan-date" dateTime={today}>
        <span>{today.slice(5).replace("-", ".")}</span>
        <small>({new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "Asia/Seoul" })
          .format(new Date(today + "T12:00:00+09:00"))})</small>
      </time></h2>
        <button ref={addButton} className="soft" aria-haspopup="dialog" disabled={!tasks.size} onClick={() => edit(fresh(new Date().getHours() * 60))}>＋ 블록 추가</button></header>
      {editorOpen && <dialog ref={panel} className="block-panel" aria-labelledby="block-panel-title"
        onCancel={e => { e.preventDefault(); edit(null); }} onClick={e => { if (e.target === e.currentTarget) edit(null); }}>
        <form className="block-editor" onSubmit={e => { e.preventDefault(); save(editor); }}>
        <h3 id="block-panel-title">{editor.id ? "블록 편집" : "블록 추가"}</h3>
        <fieldset className="block-tasks"><legend>할 일</legend>
          <div>{todaysTodos.map(todo => <label key={todo.id} style={{ "--task-color": blockColor(todo) }}>
            <input type="radio" name="block-task" value={todo.id} checked={String(todo.id) === editor.task}
              onChange={() => edit({ ...editor, task: String(todo.id) })} />
            <span>{todo.task}</span>
          </label>)}</div>
        </fieldset>
        <div className="block-time-range">{["start","end"].map(key => <label key={key}>{key === "start" ? "시작" : "종료"}<input type="time" required
          value={editor[key] == null ? "" : clock(editor[key] % 1440)} onChange={e => {
            const value = e.target.valueAsNumber / 60000;
            if (!Number.isFinite(value)) return edit({ ...editor, [key]: null });
            if (key === "end") return edit({ ...editor, end: value || 1440 });
            const duration = editor.end > editor.start && editor.start != null ? editor.end - editor.start : 30;
            edit({ ...editor, start: value, end: Math.min(1440, value + duration) });
          }} /></label>)}</div>
        <div className="duration-options" role="group" aria-label="소요 시간">{[15, 30, 60].map(length =>
          <button type="button" key={length} disabled={editor.start == null || editor.start + length > 1440}
            aria-pressed={editor.end - editor.start === length} onClick={() => edit({ ...editor, end: editor.start + length })}>
            {length === 60 ? "1시간" : length + "분"}</button>)}</div>
        {error && <span role="alert">{error}</span>}
        <div className="block-actions">
          {editor.id && <button type="button" className="block-delete" onClick={() => {setSaved(list => list.filter(b => b.id !== editor.id)); edit(null);}}>블록 삭제</button>}
          <button type="button" className="soft" onClick={() => edit(null)}>취소</button>
          <button className="primary">저장</button>
        </div>
      </form></dialog>}
      <div className="plan-scroll" ref={scroll}><div className="plan-grid" ref={grid} onDragOver={e => e.preventDefault()} onDrop={drop}
        onClick={e => { if (tasks.size) edit(fresh(at(e.clientY))); }}>
        {Array.from({length:24}, (_,h) => <div className="plan-hour" key={h}><span>{clock(h*60)}</span></div>)}
        {placed.map(({block: b, column, columns}) => <div key={b.id} className="plan-block" style={{
          top:b.start*64/60,height:(b.end-b.start)*64/60,
          "--column": column, "--columns": columns, "--block-color": blockColor(tasks.get(b.task)),
        }} onClick={e => e.stopPropagation()}>
          <button title={tasks.get(b.task).task + " · " + clock(b.start) + "–" + clock(b.end)} draggable onDragStart={e => {
            draggedBlock.current = b.id;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("planner-block", b.id);
          }} onDragEnd={() => { draggedBlock.current = null; }} onClick={() => edit(b)}>
            <span className="plan-block-label">
              <span className="plan-block-title" data-complete={tasks.get(b.task).isCompleted}>{tasks.get(b.task).isCompleted && "✓ "}{tasks.get(b.task).task}</span>
              {b.end - b.start >= 30 && <span className="plan-block-time">{clock(b.start)}–{clock(b.end)}</span>}
            </span>
          </button>
          {b.end - b.start >= 15 && <span className="plan-resize" title="종료 시간 조정" onPointerDown={e => e.target.setPointerCapture(e.pointerId)} onPointerUp={e => save({...b,end:clamp(Math.round((e.clientY - grid.current.getBoundingClientRect().top) / 16) * 15, Math.min(1440,b.start+1),1440)})}/>}
        </div>)}
      </div></div>
    </section>
  </div>;
}


