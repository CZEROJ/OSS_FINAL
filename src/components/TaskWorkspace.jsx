import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TodoPlanner } from "./TodoPlanner";
import { WeekMoveSheet, playCardFlight } from "./WeekMoveSheet";

import "./TaskWorkspace.css";
import { arrangeBlocks } from "../data/dayPlan";

const clock = minutes => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, "0")).join(":");
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const accentColors = ["var(--plan-charcoal)", "var(--plan-pearl)", "var(--brand-accent)", "var(--plan-mint)"];
function blockColor(todo) {
  const hash = Array.from(String(todo.id)).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  return accentColors[hash % accentColors.length];
}

export function TaskWorkspace({ today, todaysTodos, filter, setFilter, saved, setSaved, sortMode, setSortMode, blockMotion, agentChanges }) {

  const [editor, setEditor] = useState(null);
  const [error, setError] = useState("");
  const [dropStart,setDropStart] = useState(null);
  const scroll = useRef(null);
  const grid = useRef(null);
  const lastMotion = useRef(blockMotion);
  useLayoutEffect(() => {
    if (!blockMotion || lastMotion.current === blockMotion) return;
    lastMotion.current = blockMotion;
    const change = blockMotion.at(-1);
    if (!change || change.block.day !== today) return;
    const target = grid.current.querySelector('[data-plan-block="' + CSS.escape(change.block.id) + '"]');
    if (!target) return;
    const viewport = scroll.current;
    if (target.offsetTop < viewport.scrollTop || target.offsetTop + target.offsetHeight > viewport.scrollTop + viewport.clientHeight)
      viewport.scrollTop = Math.max(0,target.offsetTop - viewport.clientHeight / 3);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const source = grid.current.closest(".task-workspace-layout").querySelector('[data-plan-task="' + CSS.escape(change.block.task) + '"]');
    const dest = target.getBoundingClientRect();
    const previous = change.previous;
    const from = !previous && source ? source.getBoundingClientRect() : dest;
    const startHeight = (previous ? previous.end - previous.start : 30) * 64 / 60;
    const startTop = dest.top + (previous ? (previous.start - change.block.start) * 64 / 60 : 0);
    const layer = document.createElement("div");
    layer.className = "week-move-layer";
    layer.dataset.active = "";
    layer.setAttribute("popover","manual");
    layer.setAttribute("aria-hidden","true");
    layer.inert = true;
    const card = target.cloneNode(true);
    card.removeAttribute("data-plan-block");
    card.classList.add("plan-drop-preview");
    card.style.setProperty("--block-color",getComputedStyle(target).borderLeftColor);
    card.style.backgroundColor = getComputedStyle(target).backgroundColor;
    const stripe = target.querySelector(".plan-block-label");
    if (stripe) card.style.setProperty("--block-color",getComputedStyle(stripe).borderInlineStartColor);
    const cursor = document.createElement("span");
    cursor.className = "plan-flight-cursor";
    layer.append(card,cursor);
    grid.current.closest(".app").append(layer);
    layer.showPopover?.();

    const px = value => value + "px";
    const drop = {left:px(dest.left),top:px(dest.top),width:px(dest.width),height:px(startHeight)};
    const frame = (rect,offset) => ({...rect,offset});
    const point = (x,y,offset) => ({left:px(x),top:px(y),offset});
    const timing = {duration:950,easing:"ease-in-out",fill:"both"};
    const previousVisibility = target.style.visibility;
    target.style.visibility = "hidden";
    card.hidden = true;
    cursor.hidden = true;
    let disposed = false;
    function cleanup() {
      if (disposed) return;
      disposed = true;
      layer.remove();
      target.style.visibility = previousVisibility;
    }
    function resize() {
      if (disposed) return;
      card.hidden = false;
      cursor.hidden = false;
      const initial = {...drop,top:px(previous ? startTop : dest.top)};
      const animation = card.animate([frame(initial,0),frame(drop,.32),
        frame({...drop,height:px(dest.height)},.9),frame({...drop,height:px(dest.height)},1)],timing);
      cursor.animate([point(dest.left+12,startTop+8,0),point(dest.left+dest.width/2,dest.top+startHeight-2,.32),
        point(dest.left+dest.width/2,dest.bottom-2,.9),point(dest.left+dest.width/2,dest.bottom-2,1)],timing);
      animation.finished.then(cleanup,cleanup);
    }
    if (source && !previous) {
      const sheet = document.createElement("div");
      sheet.className = "original-todo task-sheet";
      sheet.append(source.cloneNode(true));
      const move = playCardFlight(layer,sheet,from,dest);
      if (move) {
        move.travel.finished.then(() => { move.flight.remove(); resize(); },cleanup);
      } else resize();
    } else resize();
    return cleanup;
  },[blockMotion,today]);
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
  const resizeEnd = (y,block) => clamp(Math.round((y - grid.current.getBoundingClientRect().top) / 16) * 15, block.start+1,1440);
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
    setDropStart(null);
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
  function dragTaskToPlan(event,id,phase) {
    const inside = phase !== "cancel" && grid.current.contains(document.elementFromPoint(event.clientX,event.clientY));
    const start = inside ? at(event.clientY) : null;
    setDropStart(phase === "move" ? start : null);
    if (inside && phase === "drop") save(fresh(start,String(id)));
    return inside;
  }
  return <WeekMoveSheet todos={todaysTodos} week={today} changes={agentChanges} label="Today">
    <div className="week-switch">
      <time className="week-switch-period" dateTime={today}>
        <strong>{new Intl.DateTimeFormat("ko-KR", { weekday: "long", timeZone: "Asia/Seoul" }).format(new Date(today + "T12:00:00+09:00"))}</strong>
        <span>{today.slice(0, 4)} · {today.slice(5).replace("-", ".")}</span>
      </time>
    </div>
    <div className="task-workspace-layout">
    <TodoPlanner sortMode={sortMode} setSortMode={setSortMode} today={today} todos={todaysTodos} filter={filter} setFilter={setFilter} onPlanDrag={dragTaskToPlan} />
    <section className="day-plan" aria-label="하루 시간표">
      <header className="block-toolbar">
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
      <div className="plan-scroll" ref={scroll}><div className="plan-grid" ref={grid} onDragOver={e => {
        e.preventDefault();
        if (e.dataTransfer.types.includes("planner-task")) setDropStart(at(e.clientY));
      }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDropStart(null); }} onDrop={drop}
        onClick={e => { if (tasks.size) edit(fresh(at(e.clientY))); }}>
        {Array.from({length:24}, (_,h) => <div className="plan-hour" key={h}><span>{clock(h*60)}</span></div>)}
        {dropStart !== null && <div className="plan-drop-slot" style={{top:dropStart*64/60,height:Math.min(30,1440-dropStart)*64/60}}>{clock(dropStart)}–{clock(Math.min(1440,dropStart+30))}</div>}
        {placed.map(({block: b, column, columns}) => <div key={b.id} data-plan-block={b.id} className="plan-block" style={{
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
          <span className="plan-resize" title="종료 시간 조정"
            onPointerDown={e => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              e.currentTarget.parentElement.style.height = (resizeEnd(e.clientY,b) - b.start)*64/60 + "px";
            }}
            onPointerCancel={e => { e.currentTarget.parentElement.style.height = (b.end-b.start)*64/60 + "px"; }}
            onPointerUp={e => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) save({...b,end:resizeEnd(e.clientY,b)});
            }} />
        </div>)}
      </div></div>
    </section>
    </div>
  </WeekMoveSheet>;
}


