import { Component, createRef } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const rowKey = (date, id) => date + ":" + id;

function boardRows(board) {
  const rows = new Map();
  for (const row of board.querySelectorAll(".week-day .week-task[data-task-id]")) {
    rows.set(rowKey(row.closest(".week-day").dataset.date, row.dataset.taskId), row);
  }
  for (const row of board.querySelectorAll("[data-plan-day] [data-plan-task]")) {
    rows.set(rowKey(row.closest("[data-plan-day]").dataset.planDay,row.dataset.planTask),row);
  }
  return rows;
}

function captureMoves(board, changes) {
  if (!changes?.some(change => change.op === "move") || reducedMotion().matches || document.hidden) return null;
  // A turn can move the same occurrence several times before publishing its final position.
  const destinations = new Map();
  for (let i = changes.length - 1; i >= 0; i--) {
    const { op, id, date, to } = changes[i];
    if (op !== "move") continue;
    const end = rowKey(to, id);
    destinations.set(rowKey(date, id), destinations.get(end) ?? end);
  }
  const rows = boardRows(board);
  const sources = [];
  for (const [key, destination] of destinations) {
    const row = rows.get(key);
    if (row && row.dataset.lifted !== "true") {
      let card = row.cloneNode(true);
      if (row.hasAttribute("data-plan-task")) {
        const sheet = document.createElement("div");
        sheet.className = "original-todo task-sheet";
        sheet.append(card);
        card = sheet;
      }
      sources.push({ destination, from: row.getBoundingClientRect(), card });
    }
  }
  return sources;
}

function onScreen(rect) {
  return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
}

function flightPath(from, to, distance) {
  const dx = to.left - from.left, dy = to.top - from.top;
  // Bow upward across columns, and toward the middle of the viewport for vertical moves.
  const direction = Math.abs(dx) > Math.abs(dy) * .4 ? Math.sign(dx)
    : Math.sign(dy) * (from.left + from.width / 2 < window.innerWidth / 2 ? 1 : -1);
  const bend = Math.min(110, Math.max(18, distance * .20));
  const cx = (from.left + to.left) / 2 + direction * dy / distance * bend * 2;
  const cy = (from.top + to.top) / 2 - direction * dx / distance * bend * 2;
  return `path("M ${from.left} ${from.top} Q ${cx} ${cy} ${to.left} ${to.top}")`;
}

export function playCardFlight(layer, card, from, to, delay = 0) {
  const distance = Math.max(1, Math.hypot(to.left - from.left, to.top - from.top));
  const flight = document.createElement("div");
  flight.className = "week-move-flight";
  flight.style.offsetPath = flightPath(from, to, distance);
  if (!flight.style.offsetPath) return;
  const duration = Math.round(1500 + Math.min(480, distance * .65));
  flight.style.setProperty("--from-width", from.width + "px");
  flight.style.setProperty("--to-width", to.width + "px");
  flight.style.setProperty("--travel-time", duration + "ms");
  flight.style.setProperty("--travel-delay", delay + "ms");
  card.classList.add("week-move-card");
  card.removeAttribute("data-task-id");
  const cursor = document.createElement("span");
  cursor.className = "week-move-cursor";
  flight.append(card, cursor);
  layer.append(flight);
  const travel = flight.getAnimations?.().find(animation => animation.animationName === "week-carry");
  if (!travel) {
    flight.remove();
    return;
  }
  return { flight, travel, duration };
}

function playMoves(board, layer, sources, controller) {
  const rows = boardRows(board);
  const flights = [];
  for (const source of sources) {
    const target = rows.get(source.destination);
    if (!target || target.contains(document.activeElement)) continue;
    const to = target.getBoundingClientRect();
    const distance = Math.hypot(to.left - source.from.left, to.top - source.from.top);
    if (distance > 1 && (onScreen(source.from) || onScreen(to))) flights.push({ ...source, target, to, distance });
  }
  if (!flights.length) return;

  const arrivals = new Map();
  const { signal } = controller;
  const stop = () => controller.abort();
  let landingDeadline;
  signal.addEventListener("abort", () => {
    clearTimeout(landingDeadline);
    for (const target of arrivals.keys()) target.removeAttribute("data-week-landing");
    layer.replaceChildren();
    if (layer.isConnected && layer.hidePopover && layer.matches(":popover-open")) layer.hidePopover();
    delete layer.dataset.active;
  }, { once: true });
  window.addEventListener("scroll", stop, { passive: true, signal });
  window.addEventListener("resize", stop, { signal });
  board.addEventListener("pointerdown", stop, { capture: true, signal });
  board.addEventListener("focusin", stop, { signal });
  document.addEventListener("visibilitychange", stop, { signal });
  reducedMotion().addEventListener("change", stop, { signal });

  layer.dataset.active = "";
  // A manual popover also paints over the CLI's native modal without taking keyboard focus.
  try { layer.showPopover?.(); } catch { stop(); return; }
  const stagger = Math.min(125, 480 / Math.max(1, flights.length - 1));
  let lastArrival = 0;
  flights.forEach(({ card, from, to, target }, index) => {
    const delay = Math.round(stagger * index);
    const move = playCardFlight(layer, card, from, to, delay);
    if (!move) return;
    const { flight, travel, duration } = move;
    lastArrival = Math.max(lastArrival, delay + duration);
    arrivals.set(target, (arrivals.get(target) ?? 0) + 1);
    target.dataset.weekLanding = "";
    function land() {
      if (signal.aborted) return;
      flight.remove();
      const remaining = arrivals.get(target) - 1;
      if (remaining) arrivals.set(target, remaining);
      else {
        arrivals.delete(target);
        target.removeAttribute("data-week-landing");
      }
      if (!layer.childElementCount) stop();
    }
    travel.finished.then(land, land);
  });
  // A paused animation may neither finish nor cancel. The saved row must still become visible.
  if (arrivals.size) landingDeadline = setTimeout(stop, lastArrival + 150);
  else stop();
}

export class WeekMoveSheet extends Component {
  board = createRef();
  layer = createRef();
  motion = null;

  getSnapshotBeforeUpdate(previous) {
    const { todos, week, changes } = this.props;
    if (previous.todos === todos && previous.week === week) return null;
    this.motion?.abort();
    if (previous.week !== week || previous.changes === changes) return null;
    return captureMoves(this.board.current, changes);
  }

  componentDidUpdate(_previous, _state, sources) {
    if (!sources?.length) return;
    this.motion = new AbortController();
    playMoves(this.board.current, this.layer.current, sources, this.motion);
  }

  componentWillUnmount() {
    this.motion?.abort();
  }

  render() {
    return <section className="weekly-sheet" aria-label={this.props.label || "주간 할 일"} ref={this.board}>
      {this.props.children}
      <div className="week-move-layer" ref={this.layer} popover="manual" inert aria-hidden="true" />
    </section>;
  }
}
