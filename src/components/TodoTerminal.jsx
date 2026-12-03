import { useEffect, useRef, useState } from "react";

const geminiWordmark = [
  "  ██████╗  ███████╗ ███╗   ███╗ ██╗ ███╗   ██╗ ██╗",
  " ██╔════╝  ██╔════╝ ████╗ ████║ ██║ ████╗  ██║ ██║",
  " ██║  ███╗ █████╗   ██╔████╔██║ ██║ ██╔██╗ ██║ ██║",
  " ██║   ██║ ██╔══╝   ██║╚██╔╝██║ ██║ ██║╚██╗██║ ██║",
  " ╚██████╔╝ ███████╗ ██║ ╚═╝ ██║ ██║ ██║ ╚████║ ██║",
  "  ╚═════╝  ╚══════╝ ╚═╝     ╚═╝ ╚═╝ ╚═╝  ╚═══╝ ╚═╝",
].join("\n");

export function TodoTerminal({ page, pages, todos, add, dispatch, setFilter, dark, setDark, agent }) {
  const dialog = useRef(null);
  const prompt = useRef(null);
  const log = useRef(null);
  const [input, setInput] = useState("");
  const [geminiSession, setGeminiSession] = useState(null);
  const [entries, setEntries] = useState([{ id: "intro", at: 0, result: "Gemini 대화는 gemini login, Todo 명령 목록은 help를 입력하세요." }]);
  const [clearedAt, setClearedAt] = useState(-1);
  const [candidates, setCandidates] = useState([]);
  const shellHistory = useRef({ commands: [], index: 0, draft: "" });
  const chatHistory = useRef({ commands: [], index: 0, draft: "" });
  const history = geminiSession ? chatHistory : shellHistory;
  const latest = agent.turns.at(-1);
  const conversation = agent.turns.map(turn => ({
    id: turn.id, at: turn.at, prefix: "gemini ›", line: turn.message,
    result: turn.status === "pending" ? "Gemini가 응답하고 있어요…" : turn.reply,
  }));
  const output = geminiSession ? conversation
    : [...entries, ...conversation.filter(turn => turn.at > clearedAt)].sort((a, b) => a.at - b.at);

  function open() {
    dialog.current.showModal();
    prompt.current.focus();
  }

  useEffect(() => {
    function shortcut(event) {
      if (event.key !== "/" || event.repeat || event.defaultPrevented || event.isComposing ||
          event.ctrlKey || event.metaKey || event.altKey || event.target.isContentEditable ||
          event.target.closest?.("textarea,input:not([type=checkbox]),select,[role=textbox],dialog,[role=dialog]")) return;
      event.preventDefault();
      open();
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => { log.current.scrollTop = log.current.scrollHeight; }, [entries, latest, geminiSession]);

  function leaveGemini() {
    geminiSession.abort("요청을 중단했어요.");
    setGeminiSession(null);
    setInput("");
    const exit = { id: crypto.randomUUID(), at: Date.now(), result: "^C" };
    setEntries(previous => [...previous, exit]);
    prompt.current.focus();
  }

  function interrupt(event) {
    if (!geminiSession || !event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (event.key.toLowerCase() !== "c" && event.code !== "KeyC") return;
    event.preventDefault();
    leaveGemini();
  }

  function complete(todo) {
    if (todo.isCompleted) return `이미 완료됨 · ${todo.task}`;
    dispatch({ type: "COMPLETE", payload: todo.id });
    return `완료 · ${todo.task}`;
  }

  const cliPath = key => "/" + (key === "home" ? "today" : key === "dashboard" ? "todo" : key);

  function execute(line) {
    const [token, ...words] = line.split(/\s+/);
    const argument = line.slice(token.length).trim();
    const command = token.toLowerCase().replace(/^\//, "");
    if (candidates.length && /^\d+$/.test(line)) {
      const match = todos.find(todo => todo.id === candidates[Number(line) - 1]);
      if (!match) return "목록에서 유효한 번호를 입력하세요.";
      setCandidates([]);
      return complete(match);
    }
    setCandidates([]);
    switch (command) {
      case "dark": {
        const mode = argument.toLowerCase();
        if (mode && mode !== "on" && mode !== "off") return "사용법: dark [on|off]";
        const next = mode ? mode === "on" : !dark;
        setDark(next);
        return next ? "다크 모드 켜짐" : "라이트 모드 켜짐";
      }
      case "pwd": return argument ? "사용법: pwd" : cliPath(page);
      case "clear": return argument ? "사용법: clear" : null;
      case "cd": {
        const target = argument.toLowerCase().replace(/^\/+|\/+$/g, "") || "dashboard";
        if (target === "today") {
          window.location.hash = "todo?view=today";
          return "/today";
        }
        const aliases = { home: "todo", dashboard: "todo", 대시보드: "todo", "자격증 일정": "exams", 통계: "stats" };
        const path = Object.hasOwn(aliases, target) ? aliases[target] : target;
        const destination = pages.find(([key, label]) => path === key || path === label.toLowerCase());
        if (!destination) return `이동할 수 있는 경로: ${pages.map(([key]) => cliPath(key)).join(", ")}`;
        window.location.hash = destination[0];
        return cliPath(destination[0]);
      }
      case "home":
        if (argument) return "사용법: home";
        window.location.hash = "todo";
        dialog.current.close();
        return "/todo";
      case "help": return `gemini login              Gemini 대화 시작 · Ctrl+C로 종료\ngemini 질문               Gemini에 한 번 요청\ncd [경로 또는 메뉴 이름]    페이지 이동 · 생략하면 Todo (${pages.map(([key]) => cliPath(key)).join(", ")})\ndark [on|off]             다크 모드 전환 (생략하면 토글)\nclear                     출력 비우기\npwd                       현재 페이지 경로\nhome                      Todo로 이동${page === "home" ? "" : "\nadd 제목                  할 일 추가"}\nlist [all|active|completed]  목록 보기\ndone 제목                 완료 처리\n↑ / ↓                     이전 명령 탐색`;
      case "gemini":
        if (argument.toLowerCase() === "login") {
          setGeminiSession(new AbortController());
          return "Gemini 대화를 시작했어요.";
        }
        return argument ? { message: argument } : "gemini login을 입력하면 대화를 시작해요.";
      case "add":
        if (page === "home") return "Todo의 주간 보기에서 추가하세요.";
        if (!argument) return "사용법: add 할 일 제목";
        add(argument);
        return `추가 · ${argument}`;
      case "list": {
        const filter = ["All", "Active", "Completed"].find(item => item.toLowerCase() === (argument.toLowerCase() || "all"));
        if (!filter) return "사용법: list [all|active|completed]";
        setFilter(filter);
        return todos.filter(todo => filter === "All" || todo.isCompleted === (filter === "Completed"))
          .map(todo => `[${todo.isCompleted ? "x" : " "}] ${todo.task}`).join("\n") || "표시할 할 일이 없어요.";
      }
      case "done": {
        if (!words.length) return "사용법: done 할 일 제목";
        const matches = todos.filter(todo => todo.task.toLowerCase().includes(argument.toLowerCase()));
        if (matches.length === 1) return complete(matches[0]);
        if (!matches.length) return "일치하는 할 일이 없어요.";
        setCandidates(matches.map(todo => todo.id));
        return ["완료할 항목의 번호를 입력하세요.", ...matches.map((todo, i) => `${i + 1}. ${todo.task}${todo.isCompleted ? " (완료)" : ""}`)].join("\n");
      }
      default: return "Todo 명령은 help로 확인하고, 자연어 대화는 gemini login으로 시작하세요.";
    }
  }

  function submit(event) {
    event.preventDefault();
    const line = input.trim();
    if (!line) return;
    const result = geminiSession ? { message: line } : execute(line);
    if (result === null) {
      setEntries([]);
      setClearedAt(Date.now());
    } else if (typeof result === "object") {
      if (!agent.ask(result.message, geminiSession?.signal)) return;
    } else {
      const entry = { id: crypto.randomUUID(), at: Date.now(), line, result };
      setEntries(previous => [...previous, entry]);
    }
    const h = history.current;
    h.commands.push(line);
    h.index = h.commands.length;
    h.draft = "";
    setInput("");
  }

  function recall(event) {
    if (event.nativeEvent.isComposing || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    const h = history.current;
    if (!h.commands.length) return;
    event.preventDefault();
    if (h.index === h.commands.length) h.draft = input;
    h.index = Math.max(0, Math.min(h.commands.length, h.index + (event.key === "ArrowUp" ? -1 : 1)));
    setInput(h.commands[h.index] ?? h.draft);
  }

  return <>
    <button className="terminal-launch" onClick={open} aria-label="터미널 열기" title="터미널 열기 (/)" aria-keyshortcuts="/" aria-haspopup="dialog"><span aria-hidden="true">›_</span></button>
    <dialog className="todo-terminal" ref={dialog} aria-labelledby="terminal-title" data-mode={geminiSession ? "gemini" : "todo"} onKeyDown={interrupt}>
      <header><strong id="terminal-title">{geminiSession ? "›_ Gemini" : "›_ Todo CLI"}</strong>
        <div className="terminal-controls">
          {geminiSession && <button type="button" className="terminal-leave" onClick={leaveGemini} aria-label="Gemini에서 나가기" aria-keyshortcuts="Control+C"><kbd>Ctrl+C</kbd> 나가기</button>}
          <button type="button" onClick={() => dialog.current.close()} aria-label="터미널 닫기">닫기 · Esc</button>
        </div>
      </header>
      {geminiSession && <div className="terminal-banner" aria-hidden="true"><pre>{geminiWordmark}</pre></div>}
      <div className="terminal-log" role="log" aria-label={geminiSession ? "Gemini 대화 기록" : "명령 실행 기록"} ref={log}>
        {output.map(({ id, prefix, line, result }) => <div key={id}>{line && <b>{prefix ?? "todo $"} {line}</b>}<pre>{result}</pre></div>)}
      </div>
      <form className="terminal-prompt" onSubmit={submit}><span aria-hidden="true">{geminiSession ? "gemini ›" : "todo $"}</span>
        <input ref={prompt} aria-label={geminiSession ? "Gemini에게 보낼 메시지" : "터미널 명령"} placeholder={geminiSession ? "메시지를 입력하세요" : undefined}
          autoComplete="off" autoCapitalize="off" spellCheck={false}
          value={input} onChange={event => setInput(event.target.value)} onKeyDown={recall} enterKeyHint="go" />
        {agent.busy && <button type="button" onClick={agent.cancel}>응답 중단</button>}</form>
    </dialog>
  </>;
}
