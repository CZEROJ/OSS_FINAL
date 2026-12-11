import { useLayoutEffect, useRef } from "react";
import { playCardFlight } from "./WeekMoveSheet";
import { blockClock } from "../data/dayPlan";

const pixelsPerMinute = 64 / 60;
const px = n => n + "px";

async function animateBlock(layer, grid, { change, target }, delay, signal) {
  const source = grid.closest(".task-workspace-layout").querySelector('[data-plan-task="' + CSS.escape(change.block.task) + '"]');
  const { left, width } = target.getBoundingClientRect();
  const top = grid.getBoundingClientRect().top + change.block.start * pixelsPerMinute;
  const height = (change.block.end - change.block.start) * pixelsPerMinute;
  const dest = { left, top, width, height, bottom:top + height };
  const previous = change.previous;
  const startHeight = (previous ? previous.end - previous.start : 30) * pixelsPerMinute;
  const startTop = dest.top + (previous ? (previous.start - change.block.start) * pixelsPerMinute : 0);
  const visibility = target.style.visibility;
  target.style.visibility = "hidden";
  try {
    if (source && !previous) {
      const sheet = document.createElement("div");
      sheet.className = "original-todo task-sheet";
      sheet.append(source.cloneNode(true));
      const move = playCardFlight(layer, sheet, source.getBoundingClientRect(), dest, delay);
      if (move) {
        await move.travel.finished;
        move.flight.remove();
        delay = 0;
      }
    }
    if (signal.aborted || !target.isConnected) return;
    const card = target.cloneNode(true);
    card.removeAttribute("data-plan-block");
    card.style.visibility = "visible";
    card.classList.add("plan-drop-preview");
    card.style.backgroundColor = getComputedStyle(target).backgroundColor;
    card.style.setProperty("--block-color", getComputedStyle(target.querySelector(".plan-block-label")).borderInlineStartColor);
    // The DOM already has the final label if the same block was changed twice in one turn.
    const time = card.querySelector(".plan-block-time");
    if (change.block.end - change.block.start < 30) time?.remove();
    else {
      const label = time ?? document.createElement("span");
      label.className = "plan-block-time";
      label.textContent = blockClock(change.block.start) + "–" + blockClock(change.block.end);
      if (!time) card.querySelector(".plan-block-label").append(label);
    }
    const cursor = document.createElement("span");
    cursor.className = "plan-flight-cursor";
    layer.append(card, cursor);
    const drop = { left:px(dest.left), top:px(dest.top), width:px(dest.width), height:px(startHeight) };
    const point = (x,y,offset) => ({ left:px(x), top:px(y), offset });
    const timing = {duration:950, delay, easing:"ease-in-out", fill:"both"};
    const animation = card.animate([
      {...drop, top:px(startTop), offset:0}, {...drop, offset:.32},
      {...drop, height:px(dest.height), offset:.9}, {...drop, height:px(dest.height), offset:1},
    ], timing);
    cursor.animate([point(dest.left+12,startTop+8,0), point(dest.left+dest.width/2,dest.top+startHeight-2,.32),
      point(dest.left+dest.width/2,dest.bottom-2,.9), point(dest.left+dest.width/2,dest.bottom-2,1)], timing);
    await animation.finished;
    card.remove();
    cursor.remove();
  } finally {
    target.style.visibility = visibility;
  }
}

// Blocks that fit in one view get their own cursors together. Finish that group
// before scrolling the timetable to the next group, keeping landing points stable.
function takeVisibleGroup(queue, grid, viewport) {
  const group = [];
  let top = Infinity;
  let bottom = -Infinity;
  while (queue.length) {
    const change = queue[0];
    const target = grid.querySelector('[data-plan-block="' + CSS.escape(change.block.id) + '"]');
    if (!target) {
      queue.shift();
      continue;
    }
    const first = Math.min(top, change.block.start * pixelsPerMinute);
    const last = Math.max(bottom, change.block.end * pixelsPerMinute);
    if (group.length && (last - first > viewport.clientHeight || group.some(item => item.target === target))) break;
    top = first;
    bottom = last;
    group.push({ change: queue.shift(), target });
  }
  if (group.length && (top < viewport.scrollTop || bottom > viewport.scrollTop + viewport.clientHeight)) {
    const withHeadroom = Math.max(top - viewport.clientHeight / 3, bottom - viewport.clientHeight);
    viewport.scrollTop = Math.max(0, Math.min(top, withHeadroom));
  }
  return group;
}

function createPlayer(grid, viewport) {
  const queue = [];
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let running = false;
  let groupController;
  function stop() {
    queue.length = 0;
    groupController?.abort();
  }
  async function play() {
    running = true;
    try {
      while (queue.length && !document.hidden && !preference.matches) {
        const group = takeVisibleGroup(queue, grid, viewport);
        if (!group.length) break;
        const layer = document.createElement("div");
        layer.className = "week-move-layer";
        layer.dataset.active = "";
        layer.setAttribute("popover", "manual");
        layer.setAttribute("aria-hidden", "true");
        layer.inert = true;
        grid.closest(".app").append(layer);
        const controller = new AbortController();
        groupController = controller;
        controller.signal.addEventListener("abort", () => {
          for (const animation of layer.getAnimations({subtree:true})) animation.cancel();
          layer.remove();
        }, { once:true });
        // A paused browser animation should never keep a real block hidden indefinitely.
        const deadline = setTimeout(() => controller.abort(), 4200);
        try {
          try { layer.showPopover?.(); }
          catch { layer.removeAttribute("popover"); }
          const stagger = Math.min(125, 480 / Math.max(1, group.length - 1));
          await Promise.allSettled(group.map((item, i) => animateBlock(layer, grid, item, i * stagger, controller.signal)));
        } finally {
          clearTimeout(deadline);
          controller.abort();
          groupController = null;
        }
      }
    } finally {
      running = false;
    }
  }
  preference.addEventListener("change", stop);
  document.addEventListener("visibilitychange", stop);
  return {
    enqueue(changes) {
      if (document.hidden || !changes.length) return;
      if (preference.matches) {
        takeVisibleGroup(changes.slice(-1), grid, viewport);
        return;
      }
      queue.push(...changes);
      if (!running) void play();
    },
    dispose() {
      stop();
      preference.removeEventListener("change", stop);
      document.removeEventListener("visibilitychange", stop);
    },
  };
}

export function useTodayBlockMotion(grid, scroll, today, changes) {
  const player = useRef(null);
  const lastBatch = useRef(changes);
  useLayoutEffect(() => {
    const instance = createPlayer(grid.current, scroll.current);
    player.current = instance;
    return () => instance.dispose();
  }, [grid, scroll, today]);
  useLayoutEffect(() => {
    if (lastBatch.current === changes) return;
    lastBatch.current = changes;
    player.current.enqueue((changes ?? []).filter(change => change.block.day === today));
  }, [changes, today]);
}
