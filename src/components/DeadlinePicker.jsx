import { useRef, useState } from "react";

const dayMs = 86400000;
const iso = date => date.toISOString().slice(0, 10);
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
const formatted = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric", month: "long", day: "numeric", weekday: "short", timeZone: "UTC",
});

export function DeadlinePicker({ value, today, onChange }) {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = new Date(month + "-01T00:00:00Z");
  const year = first.getUTCFullYear();
  const index = first.getUTCMonth();
  const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();

  function open() {
    setMonth((value || today).slice(0, 7));
    dialog.current.showModal();
  }
  function choose(day) {
    onChange(day);
    dialog.current.close();
  }
  return <div className="deadline-field">
    <span>마감일</span>
    <button ref={trigger} className="deadline-trigger" type="button" aria-haspopup="dialog"
      aria-label={"마감일 " + (value || "선택")} onClick={open}>
      <span>{value ? formatted.format(new Date(value)) : "날짜 선택"}</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>
      </svg>
    </button>
    <input className="deadline-validation" type="date" aria-label="마감일" tabIndex={-1}
      value={value} onChange={e => onChange(e.target.value)} required onInvalid={e => { e.preventDefault(); open(); }} />
    <dialog ref={dialog} className="deadline-dialog" aria-label="마감일 선택" onClose={() => trigger.current.focus()}
      onClick={e => { if (e.target === e.currentTarget) dialog.current.close(); }}>
      <div className="deadline-inner">
        <div className="deadline-month">
          <button type="button" aria-label="이전 달" onClick={() => setMonth(iso(new Date(Date.UTC(year, index - 1, 1))).slice(0,7))}>‹</button>
          <strong aria-live="polite">{year}년 {index + 1}월</strong>
          <button type="button" aria-label="다음 달" onClick={() => setMonth(iso(new Date(Date.UTC(year, index + 1, 1))).slice(0,7))}>›</button>
        </div>
        <div className="deadline-grid">
          {weekdays.map(day => <small key={day}>{day}</small>)}
          {Array.from({length: days}, (_, i) => {
            const day = month + "-" + String(i + 1).padStart(2, "0");
            return <button key={day} type="button" aria-label={day} aria-pressed={day === value}
              aria-current={day === today ? "date" : undefined} style={i === 0 ? { gridColumnStart: first.getUTCDay() + 1 } : undefined}
              onClick={() => choose(day)}>{i + 1}</button>;
          })}
        </div>
        <div className="deadline-shortcuts">
          {["오늘", "내일"].map((label, offset) => <button key={label} type="button" className="soft"
            onClick={() => choose(iso(new Date(Date.parse(today) + offset * dayMs)))}>{label}</button>)}
          <button type="button" onClick={() => dialog.current.close()}>닫기</button>
        </div>
      </div>
    </dialog>
  </div>;
}
