import { useQnetSync } from "./components/useQnetSync";
import { examPeriods } from "../shared/qnetEvents.js";
import { useEffect, useRef, useState } from "react";
import { weekDates } from "./data/weekTasks";
import { todayTasks } from "./data/dayPlan";
import { TodoTerminal } from "./components/TodoTerminal";
import { TaskReminders } from "./components/TaskReminders";
import { useWeekAgent } from "./components/useWeekAgent";
import { WeekAssistant } from "./components/WeekAssistant";
import { SidebarClock } from "./components/SidebarClock";
import { Trends } from "./components/LearningPages";
import { changeStudyTimer, emptyStudyTimer, editStudySession, removeStudySession } from "./data/studyTimer";
import { GithubProfile } from "./components/GithubProfile";
import { SidebarResizeHandle } from "./components/SidebarResizeHandle";
import { SidebarToday } from "./components/SidebarToday";
import { Context } from "./components/context/TodoContext";
import { useContext } from "react";
import { ContextProvider } from "./components/context/context";
import { Dashboard } from "./components/Dashboard";
import { TaskWorkspace } from "./components/TaskWorkspace";
import { Calendar, Exams, Stats } from "./components/Views";
import { Icon } from "./components/ui";
import { useStoredState } from "./components/useStoredState";
import { dateKey } from "./data/planner";

const pages = [
  ["todo", "Todo", 2],
  ["calendar", "Calendar", 3],
  ["trends", "Trends", 5],
  ["exams", "Certification Schedule", 4], ["stats", "Statistics", 6],
];

export default function App() {
  return <ContextProvider><Workspace /></ContextProvider>;
}

function Workspace() {
  const [study, setStudy] = useStoredState("planner-study-timer", emptyStudyTimer);
  function controlStudy(action) {
    const now = Date.now();
    setStudy(previous => changeStudyTimer(previous, action, now));
  }
  const { todos, dispatch, blocks, setBlocks } = useContext(Context);
  const [filter, setFilter] = useState("All");
  const [today, setToday] = useState(() => dateKey(new Date()));
  const todaysTodos = todayTasks(todos, today);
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
  const requestedSection = pages.some(([key]) => key === route) ? route : "todo";
  const section = requestedSection === "todo" && query.get("view") === "month" ? "calendar" : requestedSection;
  const daily = section === "todo" && (route === "home" || query.get("view") === "today");
  const all = section === "todo" && !daily && route !== "assignments" && query.get("view") !== "week";
  const [week,setWeek] = useState(0);
  const [bookmarks,setBookmarks] = useStoredState("planner-trend-bookmarks",[]);
  const [learningDraft,setLearningDraft] = useState(null);
  const dates = weekDates(today, daily ? 0 : week);
  const [chatOpen,setChatOpen] = useState(false);
  const page = section === "todo" ? (daily ? "home" : all ? "all" : "dashboard") : section;
  const [sortModes, setSortModes] = useStoredState("planner-todo-sort-modes", {});
  const [dark, setDark] = useStoredState("planner-theme", true);
  const [sidebarWidth, setSidebarWidth] = useStoredState("planner-sidebar-width", null);
  const [events, setEvents] = useStoredState("planner-events", []);
  const [eventEdits, setEventEdits] = useStoredState("planner-calendar-event-edits", {});
  const [favorites, setFavorites] = useStoredState("planner-favorites", []);
  const qnet = useQnetSync(setEvents);
  const exams = examPeriods(events, eventEdits);
  const weekAgent = useWeekAgent(dates, today, bookmarks, { study, exams, favorites, qnetStatus:qnet.status });
  const settings = useRef(null);
  const drawer = useRef(null);
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const resize = () => setMobile(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const Sidebar = mobile ? "dialog" : "aside";
  const [githubLogin, setGithubLogin] = useStoredState("planner-github-login", "CZEROJ");

  useEffect(() => {
    const update = () => {
      if (drawer.current?.open) drawer.current.close();
      if (window.location.hash !== "#todo") setLearningDraft(null);
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  function renderTodo(view) {
    const sortMode = sortModes[view] ?? "manual";
    const setSortMode = mode => setSortModes(previous => ({...previous,[view]:mode}));
    if (view === "home") return <TaskWorkspace agentChanges={weekAgent.turns.at(-1)?.changes} blockMotion={weekAgent.blockMotion} sortMode={sortMode} setSortMode={setSortMode} saved={blocks} setSaved={setBlocks} today={today} todaysTodos={todaysTodos} filter={filter} setFilter={setFilter} events={events} />;
    if (view === "calendar") return <Calendar eventEdits={eventEdits} setEventEdits={setEventEdits} key={query.get("date") || "month"} initialDate={query.get("date")} add={add} events={events} setEvents={setEvents} />;
    return <Dashboard key={view} learningDraft={view === "all" ? learningDraft : null} all={view === "all"} sortMode={view === "all" ? sortMode : undefined} setSortMode={view === "all" ? setSortMode : undefined} today={today} dates={weekDates(today,week)} week={week} setWeek={setWeek} agentChanges={weekAgent.turns.at(-1)?.changes} />;
  }
  return (
      <div className={`app ${dark ? "dark" : ""}`} style={sidebarWidth == null ? undefined : { "--sidebar": sidebarWidth + "px" }}>
        <TaskReminders todos={todos} dispatch={dispatch} />
        <header className="topbar">
          <a href="#todo" className="brand" aria-label="Twodolist 전체 할 일">
            <span>Two<span className="brand-do">do</span><span className="brand-list">list</span></span>
          </a>
          <div className="header-actions">
            <TodoTerminal agent={weekAgent} dark={dark} setDark={setDark} page={page} pages={pages} todos={todos} today={today} add={add} dispatch={dispatch} setFilter={setFilter} />
            <button className="theme" role="switch" aria-label="다크 모드" title={dark ? "라이트 모드로 전환" : "다크 모드로 전환"} aria-checked={dark} onClick={() => setDark(previous => !previous)}>
              <span className="theme-track" aria-hidden="true"><span className="theme-thumb">{dark ? "☾" : "☀"}</span></span>
            </button>
            <button className="settings-button" aria-label="설정" title="설정" aria-haspopup="dialog" onClick={() => settings.current.showModal()}><Icon name="todo-7" /></button>
            <GithubProfile login={githubLogin} />
            {mobile && <button className="menu-toggle" aria-label="메뉴 열기" aria-haspopup="dialog" aria-controls="planner-sidebar" onClick={() => drawer.current.showModal()}>
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
            </button>}
          </div>
        </header>
        <Sidebar className="sidebar" id="planner-sidebar" ref={drawer} aria-label="메뉴" onClick={mobile ? event => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right) drawer.current.close();
        } : undefined}>
          {mobile && <div className="drawer-heading"><strong>메뉴</strong><button className="menu-toggle" aria-label="메뉴 닫기" onClick={() => drawer.current.close()}>×</button></div>}
          <nav aria-label="주 메뉴">
            {pages.map(([key, label, icon]) => <a key={key} href={`#${key}`} onClick={mobile ? () => drawer.current.close() : undefined} aria-current={section === key ? "page" : undefined}>
              <Icon name={`todo-${icon}`} />{key === "exams" ? "Certification" : label}
            </a>)}
          </nav>
          <SidebarClock study={study} controlStudy={controlStudy} />
          <SidebarToday todos={todaysTodos} sortMode={sortModes.home ?? "manual"} dispatch={dispatch} />
          <SidebarResizeHandle width={sidebarWidth} onChange={setSidebarWidth} />
        </Sidebar>
        <main className={page === "home" ? "workspace todo-workspace" : "workspace planner-view"}>
          <div className="workspace-heading">
          {section === "todo" && <>
            <nav className="todo-view-picker" aria-label="할 일 보기">
            <div className="todo-view-toggle" lang="en" data-view={daily ? "today" : all ? "all" : "week"}>
              <a href="#todo" aria-current={all ? "page" : undefined}>All</a>
              <a href="#todo?view=today" aria-current={daily ? "page" : undefined}>Today</a>
              <a href="#todo?view=week" aria-current={page === "dashboard" ? "page" : undefined}>Weekly</a>
            </div>
          </nav></>}
          <h1 lang="en">{section === "todo" ? (all ? "TO DO LIST" : daily ? "Today" : "Weekly") : pages.find(([key]) => key === section)[1]}</h1>
          </div>
          {(section === "todo" || section === "calendar") && renderTodo(page)}
          {page === "trends" && <Trends busy={weekAgent.busy} onExplain={item => {
            if (weekAgent.ask(item.title + " 설명해 줘.", undefined, item)) {
              setChatOpen(true);
            }
          }} bookmarks={bookmarks} setBookmarks={setBookmarks} onStudy={item => {
            setLearningDraft(item); window.location.hash = "todo";
          }} />}
          {page === "exams" && <div className="planner-content"><Exams all={exams} {...qnet} favorites={favorites} setFavorites={setFavorites} /></div>}
          {page === "stats" && <div className="planner-content"><Stats study={study}
            onEditSession={(session, duration) => setStudy(previous => editStudySession(previous, session, duration))}
            onDeleteSession={session => setStudy(previous => removeStudySession(previous, session))} /></div>}
        </main>
        <WeekAssistant agent={weekAgent} open={chatOpen} setOpen={setChatOpen} />
        <dialog className="planner-dialog" ref={settings} aria-labelledby="settings-heading">
          <form method="dialog" className="modal" onSubmit={e => setGithubLogin(e.currentTarget.elements.githubLogin.value.trim())}>
            <h2 id="settings-heading">설정</h2>
            <label>GitHub 사용자명<input name="githubLogin" defaultValue={githubLogin} required maxLength={39} pattern="[a-zA-Z0-9]([a-zA-Z0-9\-]{0,37}[a-zA-Z0-9])?" /></label>
            <button className="primary">닫기</button>
          </form>
        </dialog>
      </div>
  );
}
