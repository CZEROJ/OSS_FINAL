import { useContext, useId, useState } from "react";
import { Context } from "./context/TodoContext";
import { ImportanceFields, ImportancePicker } from "./ImportancePicker";
import { useStoredState } from "./useStoredState";
import { describeImportance } from "../data/importance";
import { PopoverActions } from "./PopoverActions";

const options = [
  ["label", "태그", "M3 4h9l9 9-8 8-10-10z M7.5 8h.01"],
  ["importance", "중요도", "M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"],
  ["note", "메모", "M3 4h18v13H9l-5 4v-4H3z"],
];

function Glyph({ path, filled }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

export function QuickAddOptions({ values, onChange, children }) {
  const prefix = useId();
  const [tags, setTags] = useStoredState("planner-tags", ["전공", "교양", "취미", "운동"]);
  const [draft, setDraft] = useState("");
  function addTag() {
    const name = draft.trim().normalize();
    if (!name) return;
    const existing = tags.find(tag => tag.toLowerCase() === name.toLowerCase());
    if (!existing) setTags(previous => [...previous, name]);
    onChange("label", existing ?? name);
    setDraft("");
  }
  function removeTag(tag) {
    setTags(previous => previous.filter(item => item !== tag));
    if (values.label === tag) onChange("label", null);
  }
  return <div className="quick-tools" role="group" aria-label="할 일 옵션">
    {children}{options.map(([key, label, path]) => {
      const id = prefix + key;
      const value = values[key];
      const active = value != null && value !== "";
      const summary = key === "importance" ? describeImportance(value).text : value;
      const name = active ? label + " · " + summary : label;
      const close = event => event.currentTarget.closest("[popover]").hidePopover();
      return <div key={key} className="quick-tool">
        <button type="button" className="quick-trigger" popoverTarget={id} aria-label={name} data-active={active} data-importance={key === "importance" ? describeImportance(value).level : undefined}>
          <Glyph path={path} filled={key === "importance" && active} />
        </button>
        <div id={id} popover="auto" className="quick-panel" role="group" aria-labelledby={id + "-title"}
          onKeyDown={e => {
            if (e.key === "Enter" && e.target.tagName === "INPUT" && !e.nativeEvent.isComposing) {
              e.preventDefault(); e.currentTarget.hidePopover();
            }
          }}>
          <strong id={id + "-title"}>{label}</strong>
          {key === "importance" ? <>
            <ImportanceFields value={value} onChange={score => onChange(key, score)} onSelect={score => { onChange(key, score); document.getElementById(id)?.hidePopover(); }} />
          </> : key === "note" ? <textarea aria-label={label} rows="3" value={value ?? ""} onChange={e => onChange(key, e.target.value)} />
            : <>
              <div className="quick-tag-entry">
                <input aria-label="새 태그 이름" placeholder="새 태그 이름" value={draft}
                  onChange={e => setDraft(e.target.value)} onKeyDown={e => {
                    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    e.stopPropagation();
                    addTag();
                  }} />
                <button type="button" disabled={!draft.trim()} onClick={addTag}>추가</button>
              </div>
              <div className="quick-tags">{tags.map(tag =>
                <div key={tag} className="quick-tag-item">
                  <button type="button" aria-pressed={value === tag}
                    onClick={e => { onChange(key, tag); close(e); }}>{tag}</button>
                  <button type="button" aria-label={tag + " 태그 삭제"} title={tag + " 태그 삭제"}
                    onClick={() => removeTag(tag)}>×</button>
                </div>)}</div>
            </>}
          <PopoverActions onClear={e => { onChange(key, null); close(e); }} onDone={close} />
        </div>
      </div>;
    })}
  </div>;
}

export function TaskDetails({ todo }) {
  const { dispatch } = useContext(Context);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const panelId = useId();
  function update(field, value) {
    dispatch({ type: "EDIT", payload: { id: todo.id, [field]: value } });
  }
  function refreshTags() {
    try {
      const tags = JSON.parse(localStorage.getItem("planner-tags") ?? "null");
      setSuggestions(Array.isArray(tags) ? tags : ["전공", "교양", "취미", "운동"]);
    } catch { setSuggestions([]); }
  }
  return <>
    <button type="button" className="quick-details" aria-expanded={open} aria-controls={panelId}
      aria-label={todo.task + (open ? " 정보 접기" : " 정보 펼치기")}
      onClick={() => { if (!open) refreshTags(); setOpen(previous => !previous); }}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 12 12" fill="none">
      <path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg></button>
    <dl id={panelId} className="task-detail-panel" hidden={!open}>
      <div>
        <dt>중요도</dt>
        <dd><ImportancePicker entry value={todo.importance} taskTitle={todo.task}
          onChange={value => dispatch({ type: "SET_IMPORTANCE", id: todo.id, value })} /></dd>
      </div>
      <div>
        <dt id={panelId + "-tag"}>태그</dt>
        <dd><div className="detail-tag-options" role="group" aria-labelledby={panelId + "-tag"} onFocus={refreshTags}>
          {[...new Set([...suggestions, ...(todo.label ? [todo.label] : [])])].map(tag =>
            <button key={tag} type="button" aria-pressed={todo.label === tag}
              onClick={() => update("label", todo.label === tag ? null : tag)}>{tag}</button>)}
          {!suggestions.length && !todo.label && <span>등록된 태그 없음</span>}
        </div></dd>
      </div>
      <div className="task-detail-note">
        <dt><label htmlFor={panelId + "-note"}>메모</label></dt>
        <dd><textarea id={panelId + "-note"} rows={2} value={todo.note ?? ""} placeholder="메모 입력"
          onChange={event => update("note", event.target.value)} /></dd>
      </div>
    </dl>
  </>;
}
