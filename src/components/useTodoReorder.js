import { useRef, useState } from "react";

export function useTodoReorder(dispatch, onExternalDrag) {
  const gesture = useRef(null);
  const [preview, setPreview] = useState(null);

  function getTarget(event, current) {
    const bounds = current.list.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) return null;
    const y = event.clientY - bounds.top;
    const index = current.rows.filter(row => row.id !== current.id && row.center < y).length;
    if (index === current.index) return null;
    return { target:current.rows[index].id, after:index > current.index, index };
  }

  function handlers(id, ids, day) {
    function move(target, after) {
      dispatch({ type: "REORDER_TODOS", id, ids, day, target, after });
    }
    function finish(event) {
      const current = gesture.current;
      if (current?.pointer !== event.pointerId) return;
      gesture.current = null;
      if (!current.active) return;
      setPreview(null);
      if (onExternalDrag?.(event,id,event.type === "pointerup" ? "drop" : "cancel")) return;
      if (event.type !== "pointerup") return;
      const target = getTarget(event, current);
      if (target) move(target.target, target.after);
    }

    return {
      onPointerDown(event) {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        const list = event.currentTarget.closest("[data-todo-order-list]");
        const top = list.getBoundingClientRect().top;
        const rows = Array.from(list.querySelectorAll("[data-order-id]"), (el,index) => {
          const rect = el.getBoundingClientRect();
          return {id:ids[index],top:rect.top - top,height:rect.height,center:rect.top - top + rect.height/2};
        });
        const index = ids.indexOf(id);
        const row = event.currentTarget.closest("[data-order-id]").getBoundingClientRect();
        const gap = rows.length < 2 ? 0 : rows[1].top - rows[0].top - rows[0].height;
        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current = { id, ids, index, rows, stride:row.height+gap, pointer: event.pointerId, list,
          offsetX:event.clientX-row.left, offsetY:event.clientY-row.top, width:row.width,
          x: event.clientX, y: event.clientY, active: false };
      },
      onPointerMove(event) {
        const current = gesture.current;
        if (current?.pointer !== event.pointerId) return;
        if (!current.active && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return;
        current.active = true;
        onExternalDrag?.(event,id,"move");
        if (event.clientY < 40) window.scrollBy(0, -20);
        if (event.clientY > window.innerHeight - 40) window.scrollBy(0, 20);
        setPreview({ id, day, ...getTarget(event, current),
          style:{left:event.clientX-current.offsetX, top:event.clientY-current.offsetY, width:current.width} });
      },
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
      onKeyDown(event) {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const down = event.key === "ArrowDown";
        const target = ids[ids.indexOf(id) + (down ? 1 : -1)];
        if (target !== undefined) move(target, down);
      },
    };
  }

  function rowProps(id, enabled, day) {
    const current = enabled && preview?.day === day ? preview : null;
    const drag = gesture.current;
    let shift = 0;
    if (drag && current?.index != null) {
      const index = drag.ids.indexOf(id);
      if (index === drag.index) {
        const from = drag.rows[index], to = drag.rows[current.index];
        shift = to.top - from.top + (current.index > index ? to.height - from.height : 0);
      }
      if (index > drag.index && index <= current.index) shift = -drag.stride;
      if (index < drag.index && index >= current.index) shift = drag.stride;
    }
    return {
      "data-order-id": enabled ? id : undefined,
      "data-order-dragging": current?.id === id || undefined,
      style:shift ? {transform:`translateY(${shift}px)`} : undefined,
    };
  }

  return { handlers, rowProps, preview, isReordering: () => gesture.current !== null };
}
