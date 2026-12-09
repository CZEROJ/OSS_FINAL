export function PopoverActions({ onClear, onDone }) {
  return <div className="quick-panel-actions">
    <button type="button" onClick={onClear}>해제</button>
    <button type="button" onClick={onDone}>완료</button>
  </div>;
}
