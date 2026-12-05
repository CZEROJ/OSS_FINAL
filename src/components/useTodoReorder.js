import { useRef, useState } from "react";

export function useTodoReorder(dispatch) {
  const gesture = useRef(null);
  const [preview, setPreview] = useState(null);

  function getTarget(event, current) {
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-order-id]");
    if (!row || row.closest("[data-todo-order-list]") !== current.list ||
        row.dataset.orderId === String(current.id)) return null;
    const target = current.ids.find(id => String(id) === row.dataset.orderId);
    if (target === undefined) return null;
    const rect = row.getBoundingClientRect();
    return { target, after: event.clientY > (rect.top + rect.bottom) / 2 };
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
      if (event.type !== "pointerup") return;
      const target = getTarget(event, current);
      if (target) move(target.target, target.after);
    }

    return {
      onPointerDown(event) {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current = { id, ids, pointer: event.pointerId, list: event.currentTarget.closest("[data-todo-order-list]"),
          x: event.clientX, y: event.clientY, active: false };
      },
      onPointerMove(event) {
        const current = gesture.current;
        if (current?.pointer !== event.pointerId) return;
        if (!current.active && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return;
        current.active = true;
        if (event.clientY < 40) window.scrollBy(0, -20);
        if (event.clientY > window.innerHeight - 40) window.scrollBy(0, 20);
        setPreview({ id, day, ...getTarget(event, current) });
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
    return {
      "data-order-id": enabled ? id : undefined,
      "data-order-dragging": current?.id === id || undefined,
      "data-order-insert": current?.target === id ? (current.after ? "after" : "before") : undefined,
    };
  }

  return { handlers, rowProps, isReordering: () => gesture.current !== null };
}
