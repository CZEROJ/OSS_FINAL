import { useId, useRef, useState } from "react";
import { describeImportance, normalizeImportance } from "../data/importance";
import "./ImportancePicker.css";

export function ImportancePicker({ value, onChange, taskTitle, entry = false, showPrefix = false }) {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const headingId = useId();
  const [draft, setDraft] = useState(50);
  const current = describeImportance(value);
  const preview = describeImportance(draft);

  function open() {
    setDraft(normalizeImportance(value) ?? 50);
    dialog.current.showModal();
    dialog.current.querySelector("input").focus();
  }

  function select(score) {
    onChange(score);
    dialog.current.close();
  }

  return <>
    <button ref={trigger} type="button" className={entry ? "soft importance-entry" : "importance-text"}
      data-importance={current.level} aria-haspopup="dialog"
      aria-label={taskTitle ? taskTitle + " 중요도 설정, " + current.text : "중요도 설정, " + current.text}
      onClick={open}>
      {entry && <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" />
      </svg>}
      {showPrefix && "중요도: "}{current.text}
    </button>
    <dialog ref={dialog} className="weekly-date-dialog importance-dialog" aria-labelledby={headingId}
      onClose={() => trigger.current?.focus()}
      onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}>
      <div className="importance-dialog-content">
        <h3 id={headingId}>중요도 설정</h3>
        <button type="button" className="weekly-date-close" aria-label="중요도 설정 닫기" onClick={() => dialog.current.close()}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"
            strokeLinecap="round" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
        </button>
        <div className="importance-preview" data-importance={preview.level}>
          <output>{preview.text}</output>
          <input type="range" min="0" max="100" step="1" value={draft}
            aria-label="중요도 점수" aria-valuetext={preview.text}
            style={{ "--importance-progress": draft + "%" }}
            onChange={event => setDraft(event.target.valueAsNumber)} />
          <div className="importance-range-labels" aria-hidden="true"><span>낮음 0</span><span>높음 100</span></div>
        </div>
        <div className="weekly-month-actions">
          <button type="button" className="soft" onClick={() => select(null)}>지정 해제</button>
          <button type="button" className="primary" onClick={() => select(draft)}>적용</button>
        </div>
      </div>
    </dialog>
  </>;
}
