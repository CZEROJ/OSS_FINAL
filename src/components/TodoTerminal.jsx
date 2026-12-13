import { cliRows, formatRow, parseSimpleTask, parseTaskCommand, simpleTaskCommands, taskUsage } from "../data/todoCli";
import { useEffect, useRef, useState } from "react";
import ridgeline from "../assets/gemini-ridgeline.txt?raw";

const geminiLetters = [
  "  ██████╗  ███████╗ ███╗   ███╗ ██╗ ███╗   ██╗ ██╗",
  " ██╔════╝  ██╔════╝ ████╗ ████║ ██║ ████╗  ██║ ██║",
  " ██║  ███╗ █████╗   ██╔████╔██║ ██║ ██╔██╗ ██║ ██║",
  " ██║   ██║ ██╔══╝   ██║╚██╔╝██║ ██║ ██║╚██╗██║ ██║",
  " ╚██████╔╝ ███████╗ ██║ ╚═╝ ██║ ██║ ██║ ╚████║ ██║",
  "  ╚═════╝  ╚══════╝ ╚═╝     ╚═╝ ╚═╝ ╚═╝  ╚═══╝ ╚═╝",
].join("\n");

const geminiSpark = [
  "                .",
  "                :",
  "                +",
  "               .#.",
  "               :@:",
  "              .*@*.",
  "             .+@@@+.",
  "          ..:+@@@@@+:..",
  " . . .::-=+#@@@@@@@@@#+=-::.. .",
  "          '' :+@@@+: ''",
  "             .*@@@*.",
  "              .+@+.",
  "               :@:",
  "               .#.",
  "                +",
  "                :",
  "                .",
].join("\n");

function GeminiWordmark({ welcome }) {
  return <div className="terminal-wordmark" aria-hidden="true">
    {welcome && <>
      <div className="terminal-sky" />
      <pre className="terminal-ridgeline">{ridgeline.trimEnd()}</pre>
    </>}
    <pre className="terminal-spark">{geminiSpark}</pre>
    <pre className="terminal-ascii">{geminiLetters}</pre>
  </div>;
}

function TerminalHelp({ paths }) {
  const sections = [
    ["할 일 관리", [...Object.values(taskUsage), "검색 발표    제목에서 검색"]],
    ["Gemini", ["gemini login    대화 시작 · Ctrl+C로 종료", "gemini 질문    한 번 요청"]],
    ["화면 이동", [`cd [경로]    페이지 이동 (${paths})`, "pwd    현재 페이지 경로", "home    전체 할 일로 이동"]],
    ["터미널", ["dark [on|off]    다크 모드 전환", "clear    출력 비우기", "↑ / ↓    이전 명령 탐색"]],
  ];
  return <div className="terminal-help">{sections.map(([title, lines]) =>
    <section key={title}><h3>{title}</h3><pre>{lines.join("\n")}</pre></section>
  )}</div>;
}

function TerminalResize({ dialog }) {
  const drag = useRef(null);
  function resize(width, height) {
    dialog.current.style.width = Math.max(320, width) + "px";
    dialog.current.style.height = Math.max(210, height) + "px";
  }
  return <button type="button" className="terminal-resize" aria-label="터미널 크기 조절, 방향키로 조절"
    title="드래그하거나 방향키로 크기 조절" onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      const { width, height } = dialog.current.getBoundingClientRect();
      drag.current = { id: e.pointerId, width, height, x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={e => {
      const start = drag.current;
      if (start?.id === e.pointerId) resize(start.width + 2 * (e.clientX - start.x), start.height + start.y - e.clientY);
    }} onLostPointerCapture={() => { drag.current = null; }} onKeyDown={e => {
      const steps = { ArrowRight: [24, 0], ArrowLeft: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] };
      if (!Object.hasOwn(steps, e.key)) return;
      e.preventDefault();
      const { width, height } = dialog.current.getBoundingClientRect();
      const [dx, dy] = steps[e.key];
      resize(width + dx, height + dy);
    }}>⤢</button>;
}

export function TodoTerminal({ page, pages, todos, today, add, dispatch, setFilter, dark, setDark, agent }) {
  const dialog = useRef(null);
  const prompt = useRef(null);
  const log = useRef(null);
  const [input, setInput] = useState("");
  const [geminiSession, setGeminiSession] = useState(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [entries, setEntries] = useState([{ id: "intro", at: 0, result: "add 발표준비 --d 12.08 --i 80 · 검색 발표\n전체 명령은 help, Gemini 대화는 gemini login을 입력하세요." }]);
  const [clearedAt, setClearedAt] = useState(-1);
  const [candidates, setCandidates] = useState(null);
  const shellHistory = useRef({ commands: [], index: 0, draft: "" });
  const chatHistory = useRef({ commands: [], index: 0, draft: "" });
  const history = geminiSession ? chatHistory : shellHistory;
  const latest = agent.turns.at(-1);
  const conversation = agent.turns.map(turn => ({
    id: turn.id, at: turn.at, prefix: "gemini ›", line: turn.message,
    result: turn.status === "pending" ? "Gemini가 응답하고 있어요…" : turn.reply,
  }));
  const output = geminiSession ? (showWelcome ? [] : conversation)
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

  function changeTask(command, row, options) {
    if (command === "delete") {
      dispatch({ type: "DELETE", payload: row.id, day: row.day });
      return `삭제 · ${row.title} · ${options.date}`;
    }

    if (command === "move") {
      if (row.dates.length > 1) return "여러 날짜에 배정된 할 일입니다. --date로 이동할 기존 날짜를 지정하세요.";
      if (row.dates[0] === options.to) return "이미 해당 날짜에 배정되어 있어요.";
      dispatch(row.dates.length
        ? { type: "TRANSFER_WEEK_TASK", id: row.id, from: row.dates[0], to: options.to }
        : { type: "SET_DATE", id: row.id, date: options.to });
      return `이동 · ${row.title} → ${options.to}`;
    }
    const done = command === "done";
    dispatch({ type: "SET_DONE", payload: row.id, day: row.day, done });
    return (done ? "완료 · " : "미완료 · ") + row.title;
  }

  function runTask(inputCommand, argument) {
    const command = simpleTaskCommands.get(inputCommand) ?? inputCommand;
    let options;
    try { options = simpleTaskCommands.has(inputCommand)
      ? parseSimpleTask(inputCommand, argument, today)
      : parseTaskCommand(command, argument, today); }
    catch (error) { return error.message; }
    if (command === "add") {
      const { title, ...fields } = options;
      if (page === "home" && !fields.date) fields.date = today;
      add(title, fields);
      return "추가 · " + formatRow({ title, dates: fields.date ? [fields.date] : page === "all" ? [] : [today], importance: fields.importance });
    }
    const date = options.date ?? (page === "home" ? today : undefined);
    const rows = cliRows(todos, date);
    if (command === "search") {
      setFilter(options.filter);
      return rows.filter(row => row.title.toLowerCase().includes(options.search)).map(formatRow).join("\n") || "표시할 할 일이 없어요.";
    }
    const title = options.title.toLowerCase();
    const matches = rows.filter(row => command === "delete"
      ? row.title.toLowerCase() === title
      : row.title.toLowerCase().includes(title));
    if (!matches.length) return "일치하는 할 일이 없어요.";
    if (matches.length === 1) return changeTask(command, matches[0], options);
    setCandidates({ command, options, date, ids: matches.map(row => row.id) });
    return ["변경할 항목의 번호를 입력하세요.", ...matches.map((row, i) => `${i + 1}. ${formatRow(row)}`)].join("\n");
  }
  const cliPath = key => "/" + (key === "home" ? "today" : key === "dashboard" ? "todo" : key);

  function execute(line) {
    const [token] = line.split(/\s+/);
    const argument = line.slice(token.length).trim();
    const command = token.toLowerCase().replace(/^\//, "");
    if (candidates?.ids && /^\d+$/.test(line)) {
      const id = candidates.ids[Number(line) - 1];
      const row = cliRows(todos, candidates.date).find(item => item.id === id);
      if (!row) return "목록에서 유효한 번호를 입력하세요.";
      setCandidates(null);
      return changeTask(candidates.command, row, candidates.options);
    }
    setCandidates(null);
    if (simpleTaskCommands.has(command) || Object.hasOwn(taskUsage, command)) return runTask(command, argument);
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
        if (["calendar", "monthly", "월간"].includes(target)) {
          window.location.hash = "calendar";
          return "/calendar";
        }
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
      case "help": return { help: true };
      case "gemini":
        if (argument.toLowerCase() === "login") {
          setGeminiSession(new AbortController());
          setShowWelcome(true);
          return "Gemini 대화를 시작했어요.";
        }
        return argument ? { message: argument } : "gemini login을 입력하면 대화를 시작해요.";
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
    } else if (result?.message !== undefined) {
      if (!agent.ask(result.message, geminiSession?.signal)) return;
      if (geminiSession) setShowWelcome(false);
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
          <TerminalResize dialog={dialog} />
        </div>
      </header>

      {geminiSession && <div className={output.length ? "terminal-banner" : "terminal-banner is-welcome"} aria-hidden="true"><GeminiWordmark welcome={!output.length} /></div>}
      <div className="terminal-log" role="log" aria-label={geminiSession ? "Gemini 대화 기록" : "명령 실행 기록"} ref={log}>
        {output.map(({ id, prefix, line, result }) => <div key={id}>{line && <b>{prefix ?? "todo $"} {line}</b>}{result?.help ? <TerminalHelp paths={pages.map(([key]) => cliPath(key)).join(", ")} /> : <pre>{result}</pre>}</div>)}
      </div>
      <form className="terminal-prompt" onSubmit={submit}><span aria-hidden="true">{geminiSession ? "gemini ›" : "todo $"}</span>
        <input ref={prompt} aria-label={geminiSession ? "Gemini에게 보낼 메시지" : "터미널 명령"} placeholder={geminiSession ? "메시지를 입력하세요" : undefined}
          autoComplete="off" autoCapitalize="off" spellCheck={false}
          value={input} onChange={event => setInput(event.target.value)} onKeyDown={recall} enterKeyHint="go" />
        {agent.busy && <button type="button" onClick={agent.cancel}>응답 중단</button>}</form>
    </dialog>
  </>;
}
