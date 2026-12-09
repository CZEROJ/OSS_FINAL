import { useId } from "react";

export function TitlePreview({ title, className = "", children, onClick, onDoubleClick }) {
  const id = useId();
  return <>
    <button type="button" className={"title-preview-trigger " + className} popoverTarget={id} aria-haspopup="dialog"
      onClick={onClick} onDoubleClick={onDoubleClick}>{title}</button>
    <div id={id} className="quick-panel title-preview-panel" popover="auto" role="dialog" aria-labelledby={id + "-title"}>
      <strong id={id + "-title"}>{title}</strong>
      {children}
    </div>
  </>;
}
