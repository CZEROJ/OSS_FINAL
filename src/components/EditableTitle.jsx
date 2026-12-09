import { useRef, useState } from "react";

export function WeeklyTitleForm({ initialTitle, onSave, onCancel }) {
  const [draft,setDraft] = useState(initialTitle);
  return <form className="week-task-edit" onSubmit={event => {
    event.preventDefault();
    if (draft.trim()) onSave(draft.trim());
  }}>
    <input aria-label="할 일 제목 수정" autoFocus value={draft} onFocus={event => event.target.select()}
      onChange={event => setDraft(event.target.value)} onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === "Escape") { event.preventDefault(); onCancel(); }
      }} />
    <button type="submit" disabled={!draft.trim()}>저장</button>
    <button type="button" onClick={onCancel}>취소</button>
  </form>;
}

export function EditableTitle({ title, suffix = "", className, onSave, onOpen }) {
  const [draft,setDraft] = useState(null);
  const trigger = useRef(null);
  function close() {
    setDraft(null);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  if (draft === null) return <button ref={trigger} type="button" className={"title-preview-trigger " + className}
    onClick={() => { onOpen?.(); setDraft(title); }}>{title}{suffix}</button>;
  return <WeeklyTitleForm initialTitle={draft} onCancel={close} onSave={value => {
    if (value !== title) onSave(value);
    close();
  }} />;
}
