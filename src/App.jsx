import { useEffect, useRef, useState } from "react";
import { weekDates, weekTaskTitle } from "./data/weekTasks";
import { TodoTerminal } from "./components/TodoTerminal";
import { useWeekAgent } from "./components/useWeekAgent";
import { WeekAssistant } from "./components/WeekAssistant";
import { SidebarClock } from "./components/SidebarClock";
import { SidebarToday } from "./components/SidebarToday";
import { Context } from "./components/context/TodoContext";
import { useContext } from "react";
import { ContextProvider } from "./components/context/context";
import { Dashboard } from "./components/Dashboard";
import { TaskWorkspace } from "./components/TaskWorkspace";
import { Calendar, Exams, Stats } from "./components/Views";
import { Icon } from "./components/ui";
import { useStoredState } from "./components/useStoredState";
import { dateKey, todoDate } from "./data/planner";

const pages = [
  ["todo", "Todo", 2], ["calendar", "Calendar", 3],
  ["exams", "Certification Schedule", 4], ["stats", "Statistics", 6],
];

export default function App() {
  return <ContextProvider><Workspace /></ContextProvider>;
}

function Workspace() {
  const { todos, dispatch, blocks, setBlocks } = useContext(Context);
  const [filter, setFilter] = useState("All");
  const [today, setToday] = useState(() => dateKey(new Date()));
  const todaysTodos = todos.flatMap(todo => {
    if (todo.date === null) return [];
    if (!todo.backlog) return todoDate(todo) === today ? [todo] : [];
    const parts = (todo.parts || []).filter(p => p.date === today);
    return parts.length ? [{ ...todo, task: weekTaskTitle(todo, today), day: today, minutes: parts.reduce((n,p) => n + p.minutes, 0), isCompleted: parts.every(p => p.done) }] : [];
  });
  useEffect(() => {
    let timer;
    function refresh() {
      const now = new Date();
      const day = dateKey(now);
      setToday(day);
      clearTimeout(timer);
      const nextMidnight = Date.parse(day + "T00:00:00+09:00") + 86400000;
      timer = setTimeout(refresh, nextMidnight - now.getTime());
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  function add(task, { first = false, ...fields } = {}) {
    dispatch({ type: "ADD", first, payload: { ...(all && { date: null }), ...fields, id: crypto.randomUUID(), task, priority: 85, isCompleted: false } });
    if (filter === "Completed") setFilter("Active");
  }
  const [hash, setHash] = useState(() => window.location.hash);
  const [route, search] = hash.slice(1).split("?");
  const query = new URLSearchParams(search);
  const section = pages.some(([key]) => key === route) ? route : "todo";
  const daily = section === "todo" && (route === "home" || query.get("view") === "today");
  const all = section === "todo" && !daily && query.get("view") === "all";
  const [week,setWeek] = useState(0);
  const dates = weekDates(today, daily ? 0 : week);
  const weekAgent = useWeekAgent(dates, today);
  const page = section === "todo" ? (daily ? "home" : all ? "all" : "dashboard") : section;
  const [sortModes, setSortModes] = useStoredState("planner-todo-sort-modes", {});
  const sortMode = sortModes[page] ?? "manual";
  const setSortMode = mode => setSortModes(previous => ({ ...previous, [page]: mode }));
  const [dark, setDark] = useStoredState("planner-theme", true);
  const [events, setEvents] = useStoredState("planner-events", []);
  const settings = useRef(null);
  const [githubLogin, setGithubLogin] = useStoredState("planner-github-login", "CZEROJ");

  useEffect(() => {
    const update = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  return (
      <div className={`app ${dark ? "dark" : ""}`}>
        <header className="topbar">
          <a href="#home" className="brand" aria-label="Twodolist Today">
            <span>Two<span className="brand-do">do</span><span className="brand-list">list</span></span>
          </a>
          <div className="header-actions">
            <TodoTerminal agent={weekAgent} dark={dark} setDark={setDark} page={page} pages={pages} todos={page === "home" ? todaysTodos : todos} add={add} dispatch={action => dispatch({ ...action, day: page === "home" ? todaysTodos.find(t => t.id === action.payload)?.day : undefined })} setFilter={setFilter} />
            <button className="theme" role="switch" aria-label="다크 모드" title={dark ? "라이트 모드로 전환" : "다크 모드로 전환"} aria-checked={dark} onClick={() => setDark(previous => !previous)}>
              <span className="theme-track" aria-hidden="true"><span className="theme-thumb">{dark ? "☾" : "☀"}</span></span>
            </button>
            <button className="settings-button" aria-label="설정" title="설정" aria-haspopup="dialog" onClick={() => settings.current.showModal()}><Icon name="todo-7" /></button>
            <a className="profile-link" href={`https://github.com/${encodeURIComponent(githubLogin)}`} target="_blank" rel="noreferrer"
              aria-label={`@${githubLogin} GitHub 프로필 열기 (새 탭)`} title={`@${githubLogin} GitHub 프로필`}>
              <span aria-hidden="true">{githubLogin.slice(0, 1).toUpperCase()}</span>
            </a>
          </div>
        </header>
        <aside className="sidebar">
          <nav aria-label="주 메뉴">
            {pages.map(([key, label, icon]) => <a key={key} href={`#${key}`} aria-current={section === key ? "page" : undefined}>
              <Icon name={`todo-${icon}`} />{key === "exams" ? "Certification" : label}
            </a>)}
          </nav>
          <SidebarClock />
          <SidebarToday todos={todaysTodos} sortMode={sortModes.home ?? "manual"} dispatch={dispatch} />
        </aside>
        <main className={page === "home" ? "workspace todo-workspace" : "workspace planner-view"}>
          <div className="workspace-heading">
          {section === "todo" && <nav className="todo-view-picker" aria-label="할 일 보기">
            <div className="calendar-view-toggle todo-view-toggle" data-view={all ? "all" : daily ? "today" : "week"}>
              <a href="#todo?view=all" aria-current={all ? "page" : undefined}>전체</a>
              <a href="#todo" aria-current={!daily && !all ? "page" : undefined}>주간</a>
              <a href="#todo?view=today" aria-current={daily ? "page" : undefined}>오늘</a>
            </div>
          </nav>}
          <h1 lang="en">{section === "todo" ? (daily ? "Today" : "TO DO LIST") : pages.find(([key]) => key === section)[1]}</h1>
          </div>
          {(page === "dashboard" || all) && <Dashboard key={page} all={all} sortMode={all ? sortMode : undefined} setSortMode={all ? setSortMode : undefined} today={today} dates={dates} week={week} setWeek={setWeek} agentChanges={weekAgent.turns.at(-1)?.changes} />}
          {page === "home" && <TaskWorkspace sortMode={sortMode} setSortMode={setSortMode} saved={blocks} setSaved={setBlocks} today={today} todaysTodos={todaysTodos} filter={filter} setFilter={setFilter} events={events} />}
          {section === "todo" && <WeekAssistant agent={weekAgent} />}
          {page === "calendar" && <Calendar key={hash} initialDate={query.get("date")} add={add} events={events} setEvents={setEvents} />}
          {page === "exams" && <Exams events={events} setEvents={setEvents} />}
          {page === "stats" && <Stats />}
        </main>
        <dialog className="planner-dialog" ref={settings} aria-labelledby="settings-heading">
          <form method="dialog" className="modal" onSubmit={e => setGithubLogin(e.currentTarget.elements.githubLogin.value.trim())}>
            <h2 id="settings-heading">설정</h2>
            <label>GitHub 사용자명<input name="githubLogin" defaultValue={githubLogin} required maxLength={39} pattern="[a-zA-Z0-9]([a-zA-Z0-9\-]{0,37}[a-zA-Z0-9])?" /></label>
            <label><input type="checkbox" checked={dark} onChange={event => setDark(event.target.checked)} /> 다크 모드</label>
            <button className="primary">닫기</button>
          </form>
        </dialog>
      </div>
  );
}
