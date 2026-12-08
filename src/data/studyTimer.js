import { dateKey } from "./planner.js";
import { weekDates } from "./weekTasks.js";

export const emptyStudyTimer = { started: null, elapsed: 0, sessions: [] };

export function changeStudyTimer(state, action, now) {
  if (action === "start" && state.started === null) return { ...state, started: now };
  if ((action === "pause" || action === "stop") && state.started !== null) {
    const end = Math.max(state.started, now);
    return { started: null, elapsed: action === "stop" ? 0 : state.elapsed + end - state.started,
      sessions: [...state.sessions, [state.started, end]] };
  }
  if (action === "stop" && state.started === null) return { ...state, elapsed: 0 };
  return state;
}

export function studyTotals(state, now) {
  const day = dateKey(new Date(now));
  const midnight = date => Date.parse(date + "T00:00:00+09:00");
  const dayStart = midnight(day);
  const weekStart = midnight(weekDates(day)[0]);
  let today = 0, week = 0;
  function count(start, end, duration = end - start) {
    const share = since => end === start ? (start >= since && start <= now ? duration : 0)
      : Math.round(duration * (Math.max(0, Math.min(end, now) - Math.max(start, since)) / (end - start)));
    today += share(dayStart);
    week += share(weekStart);
  }
  for (const session of state.sessions) count(...session);
  if (state.started !== null) count(state.started, now);
  return { today, week };
}

export function editStudySession(state, session, duration) {
  if (!Number.isSafeInteger(duration) || duration < 0) return state;
  return { ...state, sessions: state.sessions.map(item =>
    item === session ? [item[0], item[1], duration] : item) };
}

export function removeStudySession(state, session) {
  const index = state.sessions.indexOf(session);
  if (index < 0) return state;
  // elapsed counts completed intervals since the last stop, newest first.
  const newerDuration = state.sessions.slice(index + 1).reduce((sum, [start, end]) => sum + end - start, 0);
  const counted = Math.min(session[1] - session[0], Math.max(0, state.elapsed - newerDuration));
  return { ...state, elapsed: state.elapsed - counted, sessions: state.sessions.filter((_, i) => i !== index) };
}

export function formatElapsed(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
}
