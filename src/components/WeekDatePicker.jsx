import { useId, useRef, useState } from "react";
import { monthDates, moveMonth } from "../data/weekTasks";

const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

export function WeekDatePicker({ today, value, onSelect, weekDates, allowClear = false, label, taskTitle, calendarStyle = false }) {
  const dialog = useRef(null);
  const id = useId();
  const trigger = useRef(null);
  const [month, setMonth] = useState(() => (value || today).slice(0, 7));
  const [year, monthNumber] = month.split("-").map(Number);
  const { dates, firstColumn } = monthDates(month);

  function open() {
    setMonth((value || today).slice(0, 7));
  }

  function close() {
    dialog.current.hidePopover();
    trigger.current.focus();
  }

  function choose(date) {
    onSelect(date);
    close();
  }

  const name = `${taskTitle || "할 일"} 날짜 선택, ${label || value || "미지정"}`;
  return <>
    <button ref={trigger} className={calendarStyle ? "quick-trigger" : "soft weekly-date-label"} type="button"
      popoverTarget={id} aria-haspopup="dialog" aria-label={name} title={calendarStyle ? undefined : name} data-active={Boolean(value)} onClick={open}>
      {calendarStyle ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
        <rect x="3.5" y="5.5" width="17" height="15" rx="3" /><path d="M7.5 3.5v4m9-4v4m-13 3h17" />
      </svg> : label}
    </button>
    <div id={id} ref={dialog} popover="auto" role="dialog" className="quick-panel quick-calendar" aria-label="할 일 날짜 선택">
      {weekDates ? <div className="weekly-month-grid">
        {weekDates.map((date, index) => <button key={date} type="button"
          aria-label={weekdays[index] + "요일 " + date} aria-pressed={date === value}
          aria-current={date === today ? "date" : undefined} onClick={() => choose(date)}>{weekdays[index]}</button>)}
      </div> : <>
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
        <div className="quick-panel-actions weekly-month-actions">
          {allowClear && <button type="button" disabled={!value} onClick={() => choose(null)}>해제</button>}
          <button type="button" onClick={() => choose(today)}>오늘</button>
        </div>
      </>}
    </div>
  </>;
}

