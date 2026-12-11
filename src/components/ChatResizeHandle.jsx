import { useRef } from "react";

const compactSize = { width: 336, height: 360 };
const arrowSteps = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };

export function ChatResizeHandle({ corner, onPreview, onCommit, onCancel }) {
  const drag = useRef(null);
  const skipClick = useRef(false);
  const horizontal = corner.endsWith("left") ? -1 : 1;
  const vertical = corner.startsWith("top") ? -1 : 1;

  function toggleSize(handle) {
    const { width, height } = handle.parentElement.getBoundingClientRect();
    onCommit(width <= compactSize.width + 1 && height <= compactSize.height + 1 ? null : compactSize);
  }

  function start(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const { width, height } = event.currentTarget.parentElement.getBoundingClientRect();
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, width, height, moved: false };
    skipClick.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragSize(event) {
    const start = drag.current;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 5) return null;
    start.moved = true;
    return { width: start.width + dx * horizontal, height: start.height + dy * vertical };
  }

  function finish(event) {
    if (drag.current?.id !== event.pointerId) return;
    const size = dragSize(event);
    drag.current = null;
    if (size) {
      skipClick.current = true;
      onCommit(size);
    } else if (event.pointerType === "touch") {
      skipClick.current = true;
      toggleSize(event.currentTarget);
    }
  }

  function cancel() {
    drag.current = null;
    skipClick.current = true;
    onCancel();
  }

  function cancelPointer(event) {
    if (drag.current?.id === event.pointerId) cancel();
  }

  return <button type="button" className="week-chat-resize" data-corner={corner}
    aria-label="채팅창 크기 조절" aria-controls="week-assistant-panel"
    aria-description="드래그하거나 방향키로 크기를 조절하세요. 누르면 작게 보기와 기본 크기를 전환해요."
    title="채팅창 크기 조절 · 클릭하면 크기 전환"
    onPointerDown={start} onPointerMove={event => {
      if (drag.current?.id !== event.pointerId) return;
      const size = dragSize(event);
      if (size) onPreview(size);
    }} onPointerUp={finish} onLostPointerCapture={cancelPointer} onPointerCancel={cancelPointer} onClick={event => {
      if (!skipClick.current || event.detail === 0) toggleSize(event.currentTarget);
      skipClick.current = false;
    }} onKeyDown={event => {
      if (event.key === "Escape" && drag.current) {
        event.stopPropagation();
        event.preventDefault();
        const id = drag.current.id;
        cancel();
        event.currentTarget.releasePointerCapture(id);
        return;
      }
      if (drag.current || !Object.hasOwn(arrowSteps, event.key)) return;
      event.preventDefault();
      const [dx, dy] = arrowSteps[event.key];
      const { width, height } = event.currentTarget.parentElement.getBoundingClientRect();
      onCommit({ width: width + dx * horizontal, height: height + dy * vertical });
    }}>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 12 9-9m-4 10 5-5" /></svg>
  </button>;
}
