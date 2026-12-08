import { useRef, useState } from "react";
import { monthDates, moveMonth } from "../data/weekTasks";

const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

export function WeekDatePicker({ today, value, onSelect, allowClear = false, label, taskTitle, calendarStyle = false }) {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const [month, setMonth] = useState(() => (value || today).slice(0, 7));
  const [year, monthNumber] = month.split("-").map(Number);
  const { dates, firstColumn } = monthDates(month);

  function open() {
    setMonth((value || today).slice(0, 7));
    dialog.current.showModal();
  }

  function choose(date) {
    onSelect(date);
    dialog.current.close();
  }

  const triggerStyle = !label || calendarStyle ? "weekly-date-icon" : "soft";
  return <>
    <button ref={trigger} className={label ? triggerStyle + " weekly-date-label" : triggerStyle} type="button" aria-haspopup="dialog"
      aria-label={`${taskTitle || "할 일"} 날짜 선택, ${label || value}`} onClick={open}>
      {label || <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32">
        <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <rect x="4" y="6" width="24" height="23" rx="4" />
          <path d="M10 3.5v5M22 3.5v5M4 12h24" />
        </g>
        <text x="16" y="25" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="700">{Number(value.slice(-2))}</text>
      </svg>}
    </button>
    <dialog ref={dialog} className="weekly-date-dialog" aria-label="할 일 날짜 선택"
      onClose={() => trigger.current?.focus()}
      onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}>
      <div className="weekly-date-content">
        <button type="button" className="weekly-date-close" aria-label="달력 닫기" onClick={() => dialog.current.close()}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="m4 4 8 8m0-8-8 8" />
          </svg>
        </button>
        <div className="weekly-month-heading">
          <button type="button" aria-label="이전 달" onClick={() => setMonth(previous => moveMonth(previous, -1))}>‹</button>
          <strong aria-live="polite">{year}년 {monthNumber}월</strong>
          <button type="button" aria-label="다음 달" onClick={() => setMonth(previous => moveMonth(previous, 1))}>›</button>
        </div>
        <div className="weekly-month-grid">
          {weekdays.map(day => <small key={day}>{day}</small>)}
          {dates.map((date, index) => <button key={date} type="button" aria-label={date}
            aria-current={date === today ? "date" : undefined} aria-pressed={date === value}
            style={index === 0 ? { gridColumnStart: firstColumn } : undefined}
            onClick={() => choose(date)}>{index + 1}</button>)}
        </div>
        <div className="weekly-month-actions">
          <button type="button" className="soft weekly-month-today" onClick={() => choose(today)}>오늘</button>
          {allowClear && <button type="button" className="soft" disabled={!value} onClick={() => choose(null)}>날짜 지정 해제</button>}
          <button type="button" className="soft" onClick={() => dialog.current.close()}>닫기</button>
        </div>
      </div>
    </dialog>
  </>;
}

