import { useRef } from "react";

const min = 176;
const max = 360;
const clamp = width => Math.min(max, Math.max(min, Math.round(width)));

export function SidebarResizeHandle({ width, onChange }) {
  const drag = useRef(null);
  function currentWidth(handle) {
    return handle.parentElement.getBoundingClientRect().width;
  }
  return <div className="sidebar-resize" role="separator" aria-orientation="vertical"
    aria-label="사이드바 너비" aria-controls="planner-sidebar" aria-valuemin={min} aria-valuemax={max}
    aria-valuenow={width ?? (window.matchMedia("(max-width: 1050px)").matches ? min : 208)} tabIndex={0}
    title="드래그하거나 좌우 방향키로 너비 조절"
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      drag.current = { id:e.pointerId, x:e.clientX, width:currentWidth(e.currentTarget) };
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e => {
      if (drag.current?.id === e.pointerId) onChange(clamp(drag.current.width + e.clientX - drag.current.x));
    }}
    onLostPointerCapture={() => { drag.current = null; }}
    onKeyDown={e => {
      const current = currentWidth(e.currentTarget);
      const sizes = { ArrowLeft:current - 16, ArrowRight:current + 16, Home:min, End:max };
      if (!Object.hasOwn(sizes,e.key)) return;
      e.preventDefault();
      onChange(clamp(sizes[e.key]));
    }} />;
}
