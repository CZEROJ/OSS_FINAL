import { useId, useRef, useState } from "react";
import { describeImportance, normalizeImportance } from "../data/importance";
import "./ImportancePicker.css";
import { PopoverActions } from "./PopoverActions";

export function ImportanceFields({ value, onChange, onSelect }) {
  return <>
            <div className="quick-flags">{[null, 25, 50, 85].map(score => {
              const { level, text } = describeImportance(score);
              return <button key={level} type="button" data-importance={level} aria-label={text} title={text}
                aria-pressed={describeImportance(value).level === level}
                onClick={() => onSelect(score)}><svg width="18" height="18" viewBox="0 0 24 24" fill={score === null ? "none" : "currentColor"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" /></svg></button>;
            })}</div>
            <label>점수 {value ?? "미지정"}<input type="range" min="0" max="100" value={value ?? 50}
              onChange={e => onChange(e.target.valueAsNumber)} /></label>
  </>;
}

export function ImportancePicker({ value, onChange, taskTitle, entry = false }) {
  const panel = useRef(null);
  const trigger = useRef(null);
  const headingId = useId();
  const [draft, setDraft] = useState(50);
  const current = describeImportance(value);


  function open() {
    setDraft(normalizeImportance(value));
  }

  function select(score) {
    onChange(score);
    panel.current.hidePopover();
    trigger.current.focus();
  }

  return <>
    <button ref={trigger} type="button" className={entry ? "soft importance-entry" : "importance-text"}
      data-importance={current.level} title={"중요도 · " + current.text} aria-haspopup="dialog"
      aria-label={taskTitle ? taskTitle + " 중요도 설정, " + current.text : "중요도 설정, " + current.text}
      popoverTarget={headingId + "-panel"} onClick={open}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill={current.level === "normal" ? "none" : "currentColor"}
        stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" />
      </svg>
      {entry && (current.level === "normal" ? "중요도" : current.text)}
    </button>
    <div ref={panel} id={headingId + "-panel"} popover="auto" role="dialog" className="quick-panel importance-dialog" aria-labelledby={headingId}>
        <strong id={headingId}>중요도</strong>
        <ImportanceFields value={draft} onChange={setDraft} onSelect={select} />
        <PopoverActions onClear={() => select(null)} onDone={() => select(draft)} />
    </div>
  </>;
}
