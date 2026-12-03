import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Context } from "./context/TodoContext";
import { runWeekTurn } from "../data/weekAgent";

const sessionKey = "planner-week-agent-conversation";

function restoreConversation() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) || "[]");
    return saved.filter(turn => turn?.status === "done" && typeof turn.week === "string" &&
      typeof turn.message === "string" && typeof turn.reply === "string" && Array.isArray(turn.changes));
  } catch {
    return [];
  }
}

async function generate(payload, signal) {
  const response = await fetch("/api/week-agent", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(65000)]),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !Array.isArray(data.parts)) throw Error(data.error || "Gemini 서버에 연결하지 못했어요.");
  return data.parts;
}

export function useWeekAgent(dates, today) {
  const { todos, commitTodos } = useContext(Context);
  const [allTurns, setAllTurns] = useState(restoreConversation);
  const running = useRef(null);
  const start = dates[0];
  const turns = allTurns.filter(turn => turn.week === start);
  const busy = allTurns.some(turn => turn.status === "pending");

  useEffect(() => {
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(allTurns.filter(turn => turn.status === "done").slice(-64)));
    } catch {
      // The in-memory conversation is still available when browser storage is full or disabled.
    }
  }, [allTurns]);

  useLayoutEffect(() => () => {
    running.current?.abort("주가 바뀌거나 화면이 닫혀 요청을 중단했어요.");
  }, [start]);

  function ask(input, sessionSignal) {
    const message = input.trim();
    if (!message || running.current || sessionSignal?.aborted) return false;
    const id = crypto.randomUUID();
    const controller = new AbortController();
    const signal = sessionSignal ? AbortSignal.any([controller.signal, sessionSignal]) : controller.signal;
    running.current = controller;
    const history = turns.filter(turn => turn.status === "done").slice(-16)
      .map(({ message, reply, changes }) => ({ message, reply, changes }));
    setAllTurns(previous => [...previous, { id, at: Date.now(), week: start, message, status: "pending" }]);
    function finish(result) {
      setAllTurns(previous => previous.map(turn => turn.id === id ? { ...turn, ...result } : turn));
    }
    async function run() {
      try {
        const result = await runWeekTurn({ todos, dates, today, message, history, generate, signal });
        signal.throwIfAborted();
        if (result.changes.length && !commitTodos(todos, result.todos, result.deletions)) {
          throw Error("응답을 기다리는 동안 할 일이 바뀌었어요. 최신 목록으로 다시 요청해 주세요.");
        }
        finish({ status: "done", reply: result.reply, changes: result.changes });
      } catch (error) {
        let reply = error.message;
        if (signal.aborted) reply = typeof signal.reason === "string" ? signal.reason : "요청을 중단했어요.";
        else if (error.name === "TimeoutError") reply = "응답이 지연됐어요. 잠시 후 다시 시도해 주세요.";
        else if (error instanceof TypeError) reply = "네트워크 연결을 확인하고 다시 시도해 주세요.";
        finish({ status: "error", reply });
      } finally {
        running.current = null;
      }
    }
    void run();
    return true;
  }

  return { turns, busy, ask, cancel: () => running.current?.abort("요청을 중단했어요.") };
}
