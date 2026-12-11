import { useLayoutEffect, useRef, useState } from "react";
import spark from "../assets/gemini-spark.svg";
import { assistantPlacement, launcherSize, nearestCorner, resolveCorner } from "./assistantPlacement";
import { ChatResizeHandle } from "./ChatResizeHandle";
import { useStoredState } from "./useStoredState";

function relativePosition(left, top, area) {
  const fraction = (offset, span) => Math.max(0, Math.min(1, offset / Math.max(1, span - launcherSize)));
  return { x: fraction(left, area.width), y: fraction(top, area.height) };
}

export function AssistantDock({ open, onToggle, launcher, children }) {
  const bounds = useRef(null);
  const gesture = useRef(null);
  const skipClick = useRef(false);
  const [saved, setSaved] = useStoredState("planner-gemini-position", null);
  const [preferredSize, setPreferredSize] = useStoredState("planner-gemini-panel-size", null);
  const [resizePreview, setResizePreview] = useState(null);
  const [preview, setPreview] = useState(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const corner = resolveCorner(saved);
  const { panel, grip, launcher: anchor } = assistantPlacement(size.width, size.height, corner, resizePreview ?? preferredSize);
  const button = preview ? {
    left: preview.x * Math.max(0, size.width - launcherSize),
    top: preview.y * Math.max(0, size.height - launcherSize),
  } : anchor;

  useLayoutEffect(() => {
    const area = bounds.current;
    const app = area.closest(".app");
    const main = app.querySelector("main.workspace");
    const header = app.querySelector(".topbar");
    const sidebar = app.querySelector("#planner-sidebar");
    const viewport = window.visualViewport;
    function measure() {
      const rect = main.getBoundingClientRect();
      const frame = app.getBoundingClientRect();
      const sidebarRight = sidebar.getBoundingClientRect().right;
      const viewLeft = viewport?.offsetLeft ?? 0;
      const viewTop = viewport?.offsetTop ?? 0;
      const viewRight = viewLeft + (viewport?.width ?? document.documentElement.clientWidth);
      const viewBottom = viewTop + (viewport?.height ?? document.documentElement.clientHeight);
      // On desktop the main grid column extends past the centered content; on mobile the sidebar is above it.
      const left = Math.max(viewLeft, sidebarRight <= rect.left + 1 ? sidebarRight : frame.left);
      const top = Math.max(viewTop, rect.top, header.getBoundingClientRect().bottom);
      Object.assign(area.style, {
        left: left + "px", top: top + "px",
        width: Math.max(0, Math.min(viewRight, frame.right) - left) + "px",
        height: Math.max(0, Math.min(viewBottom, rect.bottom) - top) + "px",
      });
      const width = area.clientWidth;
      const height = area.clientHeight;
      setSize(last => last.width === width && last.height === height ? last : { width, height });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    observer.observe(header);
    observer.observe(sidebar);
    viewport?.addEventListener("resize", measure);
    viewport?.addEventListener("scroll", measure);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", measure);
      viewport?.removeEventListener("scroll", measure);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  function start(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const rect = launcher.current.getBoundingClientRect();
    skipClick.current = false;
    gesture.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top,
      position: null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    if (!drag.position && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    const area = bounds.current;
    const rect = area.getBoundingClientRect();
    drag.position = relativePosition(event.clientX - rect.left - area.clientLeft - drag.offsetX,
      event.clientY - rect.top - area.clientTop - drag.offsetY, size);
    setPreview(drag.position);
  }

  function finish(event) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    if (event.type === "pointerup") move(event);
    if (drag.position) {
      skipClick.current = true;
      if (event.type === "pointerup") setSaved(nearestCorner(drag.position.x, drag.position.y));
    } else if (event.type === "pointerup" && event.pointerType === "touch") {
      // A captured touch tap may end without a compatibility click.
      skipClick.current = true;
      onToggle();
    }
    gesture.current = null;
    setPreview(null);
  }

  function moveWithKeys(event) {
    const [vertical, horizontal] = corner.split("-");
    const next = { ArrowLeft: vertical + "-left", ArrowRight: vertical + "-right",
      ArrowUp: "top-" + horizontal, ArrowDown: "bottom-" + horizontal }[event.key];
    if (!next) return;
    event.preventDefault();
    setSaved(next);
  }

  function commitSize(request) {
    const { panel: fitted } = assistantPlacement(size.width, size.height, corner, request);
    setPreferredSize(request ? { width: fitted.width, height: fitted.height } : null);
    setResizePreview(null);
  }

  return <div className="week-assistant" ref={bounds} style={{ visibility: Math.min(size.width, size.height) < launcherSize ? "hidden" : undefined }}>
    {open && <div className="week-chat-position" style={panel} onKeyDown={event => {
      if (event.key === "Escape" && !event.nativeEvent.isComposing) { event.preventDefault(); onToggle(); }
    }}>
      {children}
      <ChatResizeHandle corner={grip} onPreview={setResizePreview} onCommit={commitSize} onCancel={() => setResizePreview(null)} />
    </div>}
    <button ref={launcher} type="button" className="week-chat-launch" style={{ ...button, width: launcherSize, height: launcherSize }}
      data-dragging={!!preview} aria-label={open ? "Gemini 도우미 닫기" : "Gemini 도우미 열기"}
      title="Gemini · 드래그로 모서리 이동" aria-description="드래그하거나 방향키를 눌러 메인 영역의 네 모서리로 옮길 수 있어요."
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? "week-assistant-panel" : undefined}
      onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onKeyDown={moveWithKeys} onClick={event => {
        if (!skipClick.current || event.detail === 0) onToggle();
        skipClick.current = false;
      }}><img src={spark} alt="" draggable={false} /></button>
  </div>;
}
