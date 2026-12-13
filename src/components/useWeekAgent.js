import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Context } from "./context/TodoContext";
import { runWeekTurn } from "../data/weekAgent";
import { statsForMonth, statsForWeek } from "../data/stats";
import { studyTotals } from "../data/studyTimer";
import { chartTopic, chatChart } from "../data/chatChart";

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

export function useWeekAgent(dates, today, bookmarks, { study, exams, favorites, qnetStatus }) {
  const { todos, blocks, commitTodos } = useContext(Context);
  const planner = useRef({ todos, blocks });
  useLayoutEffect(() => { planner.current = { todos, blocks }; }, [todos, blocks]);
  const [blockMotion,setBlockMotion] = useState(null);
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

  function ask(input, sessionSignal, trend) {
    const message = input.trim();
    if (!message || running.current || sessionSignal?.aborted) return false;
    const id = crypto.randomUUID();
    const controller = new AbortController();
    const signal = sessionSignal ? AbortSignal.any([controller.signal, sessionSignal]) : controller.signal;
    running.current = controller;
    const history = turns.filter(turn => turn.status === "done").slice(-16)
      .map(({ message, reply, changes, card }) => ({ message, reply, changes, card }));
    setAllTurns(previous => [...previous, { id, at: Date.now(), week: start, message, status: "pending" }]);
    function finish(result) {
      setAllTurns(previous => previous.map(turn => turn.id === id ? { ...turn, ...result } : turn));
    }
    async function run() {
      try {
        const now = new Date();
        const topic = trend ? undefined : chartTopic(message);
        const learning = {
          certificationSchedule: {
            syncStatus:qnetStatus,
            exams:exams.map(({id,name,start,end,examDates,resultDates}) => ({
              name, registration:{start,end}, examDates, resultDates,
              favorite:[id,id+"-start",id+"-end"].some(key => favorites.includes(key)),
            })),
          },
        };
        if (trend) {
          const {title,url,description,meta} = trend;
          let readme;
          const repo = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/?$/.exec(url);
          if (repo) {
            try {
              const response = await fetch("https://api.github.com/repos/" + repo[1] + "/readme", {
                headers:{Accept:"application/vnd.github.raw+json"},
                signal:AbortSignal.any([signal, AbortSignal.timeout(5000)])
              });
              if (response.ok) readme = (await response.text()).slice(0,12000);
            } catch { signal.throwIfAborted(); }
          }
          learning.card = {title,url,description,meta,readme};
        }
        if (/북마크|트렌드|관심 저장소|bookmark/i.test(message)) {
          learning.bookmarks = bookmarks.slice(0,30).map(({title,url}) => ({title,url}));
        }
        if (topic === "assignments" || /과제|마감|시험|추천|안 겹|LMS/i.test(message)) {
          try {
            const response = await fetch("/api/assignments?week="+start,{signal});
            if (!response.ok) throw Error();
            learning.assignments = (await response.json()).map(({title,course,due,submitted})=>({title,course,due,submitted}));
          } catch { signal.throwIfAborted(); learning.assignmentsError = "주간 LMS 과제를 조회하지 못했습니다."; }
        }
        function generateTurn(source) {
          learning.statistics = {
            thisWeek:statsForWeek(source.todos, 0, now), lastWeek:statsForWeek(source.todos, -1, now),
            thisMonth:statsForMonth(source.todos, 0, now), studyMilliseconds:studyTotals(study, now.getTime()),
          };
          return runWeekTurn({ ...source, dates, today, message, history, signal, generate: (payload,requestSignal) =>
            generate({...payload, learning}, requestSignal) });
        }
        let source = planner.current;
        let result = await generateTurn(source);
        // A manual change can land while Gemini is answering even a read-only question.
        if (!result.changes.length && source !== planner.current) {
          signal.throwIfAborted();
          source = planner.current;
          result = await generateTurn(source);
        }
        signal.throwIfAborted();
        const plan = result.blocks === source.blocks ? null : {expected:source.blocks,next:result.blocks};
        if (source !== planner.current || (result.changes.length && !commitTodos(source.todos, result.todos, result.deletions, plan))) {
          throw Error("응답을 기다리는 동안 할 일이나 시간표가 바뀌었어요. 최신 상태로 다시 요청해 주세요.");
        }
        if (plan) setBlockMotion(result.changes.filter(change => change.op === "schedule_block"));
        const chart = !result.changes.length && topic
          ? chatChart({ topic, message, dates, today, now, todos: source.todos, learning }) : undefined;
        finish({ status: "done", reply: result.reply, changes: result.changes, card: learning.card, chart });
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

  return { turns, busy, ask, blockMotion, cancel: () => running.current?.abort("요청을 중단했어요.") };
}
