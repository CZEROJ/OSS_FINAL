import { useEffect, useId, useRef, useState } from "react";
import "./TodoOrderControls.css";

const sortOptions = [
  { value: "manual", label: "사용자 지정 순서", icon: "M4 6h13M4 12h9M4 18h5m10-8v10m-3-3 3 3 3-3" },
  { value: "importance", label: "중요도 높은 순", icon: "M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" },
  { value: "date", label: "수행 날짜 순", icon: "M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" },
];

function SortIcon({ path, size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>;
}

export function TodoSort({ value, onChange, allowDate = false }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const menu = useRef(null);
  const menuId = useId();
  const options = allowDate ? sortOptions : sortOptions.slice(0, 2);
  const current = options.find(option => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector('[aria-checked="true"]')?.focus();
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function menuKeys(event) {
    const buttons = [...menu.current.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement);
    if ((event.key === "Enter" || event.key === " ") && index >= 0) {
      event.preventDefault();
      buttons[index].click();
      return;
    }
    const last = buttons.length - 1;
    const targets = { ArrowDown: (index + 1) % buttons.length, ArrowUp: (index + last) % buttons.length, Home: 0, End: last };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    buttons[targets[event.key]].focus();
  }

  return <div className="todo-sort-control" ref={root} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (open && event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }}>
    <button type="button" className="soft todo-sort" ref={trigger} aria-haspopup="menu" aria-expanded={open}
      aria-controls={menuId} aria-label={"할 일 정렬, " + current.label}
      onClick={() => setOpen(previous => !previous)} onKeyDown={event => {
        if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          event.preventDefault();
          setOpen(true);
        }
      }}>
      <SortIcon path={sortOptions[0].icon} size={15} />
      <span>{current.label}</span>
      <SortIcon path="m6 9 6 6 6-6" size={12} />
    </button>
    <div className="todo-sort-menu" role="menu" aria-label="정렬 방식" id={menuId} ref={menu}
      hidden={!open} onKeyDown={menuKeys}>
      {options.map(option => <button key={option.value} type="button" role="menuitemradio" tabIndex={-1}
        aria-checked={current.value === option.value} onClick={() => { onChange(option.value); close(); }}>
        <SortIcon path={option.icon} />
        <span>{option.label}</span>
        <span className="todo-sort-check" aria-hidden="true">
          {current.value === option.value && <SortIcon path="m5 12 4 4L19 6" />}
        </span>
      </button>)}
    </div>
  </div>;
}

export function TodoOrderGrip({ title, enabled, handlers }) {
  return <span className="todo-grip-slot">
    {enabled && <button type="button" className="todo-grip" aria-label={title + " 순서 변경"}
      aria-keyshortcuts="ArrowUp ArrowDown" title="드래그 또는 위·아래 방향키로 순서 변경" {...handlers}>
      <svg width="13" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true">
        <circle cx="4" cy="4" r="1.35" /><circle cx="8" cy="4" r="1.35" />
        <circle cx="4" cy="8" r="1.35" /><circle cx="8" cy="8" r="1.35" />
        <circle cx="4" cy="12" r="1.35" /><circle cx="8" cy="12" r="1.35" />
      </svg>
    </button>}
  </span>;
}
