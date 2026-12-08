import { useQnetSync } from "./components/useQnetSync";
import { examPeriods } from "../shared/qnetEvents.js";
import { useEffect, useRef, useState } from "react";
import { weekDates, weekTaskTitle } from "./data/weekTasks";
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
import { dateKey, todoDate } from "./data/planner";

const todoViews = {all:"Home", home:"Today", dashboard:"Weekly", calendar:"Monthly"};
const viewKeys = {all:"all",home:"today",dashboard:"week",calendar:"month"};
function todoLink(left,right) {
  const params = new URLSearchParams();
  if (left !== "all") params.set("view",viewKeys[left]);
  if (right) params.set("split",viewKeys[right]);
  return "#todo" + (params.size ? "?" + params : "");
}

const pages = [
  ["todo", "Todo", 2],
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
  const monthly = section === "todo" && (route === "calendar" || query.get("view") === "month");
  const daily = section === "todo" && !monthly && (route === "home" || query.get("view") === "today");
  const all = section === "todo" && !daily && !monthly && route !== "assignments" && query.get("view") !== "week";
  const [week,setWeek] = useState(0);
  const [bookmarks,setBookmarks] = useStoredState("planner-trend-bookmarks",[]);
  const [learningDraft,setLearningDraft] = useState(null);
  const dates = weekDates(today, daily ? 0 : week);
  const [chatOpen,setChatOpen] = useState(false);
  const page = section === "todo" ? (monthly ? "calendar" : daily ? "home" : all ? "all" : "dashboard") : section;
  const [sortModes, setSortModes] = useStoredState("planner-todo-sort-modes", {});
  const right = section === "todo" && Object.keys(viewKeys).find(key => key !== page && viewKeys[key] === query.get("split"));
  const [splitPercent,setSplitPercent] = useStoredState("planner-todo-split-percent",50);
  const clampSplit = value => Math.max(25,Math.min(75,value));
  const [dark, setDark] = useStoredState("planner-theme", true);
  const [sidebarWidth, setSidebarWidth] = useStoredState("planner-sidebar-width", null);
  const [events, setEvents] = useStoredState("planner-events", []);
  const [eventEdits, setEventEdits] = useStoredState("planner-calendar-event-edits", {});
  const [favorites, setFavorites] = useStoredState("planner-favorites", []);
  const qnet = useQnetSync(setEvents);
  const exams = examPeriods(events, eventEdits);
  const weekAgent = useWeekAgent(dates, today, bookmarks, { study, exams, favorites, qnetStatus:qnet.status });
  const settings = useRef(null);
  const [githubLogin, setGithubLogin] = useStoredState("planner-github-login", "CZEROJ");

  useEffect(() => {
    const update = () => {
      if (window.location.hash !== "#todo") setLearningDraft(null);
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const splitButton = <a className="todo-split-button" href={right ? todoLink(page) : todoLink(page,page === "home" ? "dashboard" : "home")}
          aria-label={right ? "분할 닫기" : "화면 분할"}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            {right ? <path d="m6 6 12 12M18 6 6 18"/> : <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/></>}
          </svg>
        </a>;
  function renderTodo(view) {
    const sortMode = sortModes[view] ?? "manual";
    const setSortMode = mode => setSortModes(previous => ({...previous,[view]:mode}));
    if (view === "home") return <TaskWorkspace agentChanges={weekAgent.turns.at(-1)?.changes} blockMotion={weekAgent.blockMotion} sortMode={sortMode} setSortMode={setSortMode} saved={blocks} setSaved={setBlocks} today={today} todaysTodos={todaysTodos} filter={filter} setFilter={setFilter} events={events} />;
    if (view === "calendar") return <Calendar eventEdits={eventEdits} setEventEdits={setEventEdits} key={query.get("date") || "month"} initialDate={query.get("date")} add={add} events={events} setEvents={setEvents} />;
    return <Dashboard key={view} learningDraft={view === "all" ? learningDraft : null} all={view === "all"} sortMode={view === "all" ? sortMode : undefined} setSortMode={view === "all" ? setSortMode : undefined} today={today} dates={weekDates(today,week)} week={week} setWeek={setWeek} agentChanges={weekAgent.turns.at(-1)?.changes} />;
  }
  function pane(view,side) {
    return <section className="todo-pane" aria-label={side === "left" ? "왼쪽 보기" : "오른쪽 보기"}>
      <div className="split-view-options" role="group" aria-label={side === "left" ? "왼쪽 보기 선택" : "오른쪽 보기 선택"}>
        {Object.entries(todoViews).map(([next,label]) => <button key={next} type="button" aria-pressed={next === view}
          onClick={() => { window.location.hash = side === "left" ? todoLink(next,next === right ? page : right) : todoLink(next === page ? right : page,next); }}>
          {label}
        </button>)}
      </div>
      {renderTodo(view)}
    </section>;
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
          </div>
        </header>
        <aside className="sidebar" id="planner-sidebar">
          <nav aria-label="주 메뉴">
            {pages.map(([key, label, icon]) => <a key={key} href={`#${key}`} aria-current={section === key ? "page" : undefined}>
              <Icon name={`todo-${icon}`} />{key === "exams" ? "Certification" : label}
            </a>)}
          </nav>
          <SidebarClock study={study} controlStudy={controlStudy} />
          <SidebarToday todos={todaysTodos} sortMode={sortModes.home ?? "manual"} dispatch={dispatch} />
          <SidebarResizeHandle width={sidebarWidth} onChange={setSidebarWidth} />
        </aside>
        <main className={right ? "workspace todo-split-workspace" : page === "home" ? "workspace todo-workspace" : "workspace planner-view"}>
          {!right && <div className="workspace-heading">
          {section === "todo" && <>
            <nav className="todo-view-picker" aria-label="할 일 보기">
            <a className="todo-home" href="#todo" aria-label="Home · 전체 할 일" aria-current={all ? "page" : undefined}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m3 10 7.7-6.5a2 2 0 0 1 2.6 0L21 10" />
                <path d="M5.5 10.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-8.5M10 20v-5a2 2 0 0 1 4 0v5" />
              </svg>
            </a>
            <div className="todo-view-toggle" lang="en" data-view={daily ? "today" : monthly ? "month" : all ? "all" : "week"}>
              <a href="#todo?view=today" aria-current={daily ? "page" : undefined}>Today</a>
              <a href="#todo?view=week" aria-current={page === "dashboard" ? "page" : undefined}>Weekly</a>
              <a href="#todo?view=month" aria-current={monthly ? "page" : undefined}>Monthly</a>
            </div>
            {splitButton}
          </nav></>}
          <h1 lang="en">{section === "todo" ? (all ? "TO DO LIST" : monthly ? "Monthly" : daily ? "Today" : "Weekly") : pages.find(([key]) => key === section)[1]}</h1>
          </div>}
          {section === "todo" && (right ? <>
            <div className="split-top-actions">{splitButton}</div>
            <div className="todo-split" style={{"--split-left":splitPercent+"fr","--split-right":(100-splitPercent)+"fr"}}>
              {pane(page,"left")}
              <div role="separator" tabIndex={0} aria-label="보기 너비 조절" aria-orientation="vertical" aria-valuemin={25} aria-valuemax={75} aria-valuenow={splitPercent}
                onPointerDown={e => { if (e.button === 0) e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  const rect = e.currentTarget.parentElement.getBoundingClientRect();
                  setSplitPercent(clampSplit(Math.round((e.clientX-rect.left)*100/rect.width)));
                } }}
                onKeyDown={e => { if (["ArrowLeft","ArrowRight"].includes(e.key)) {
                  e.preventDefault(); setSplitPercent(n => clampSplit(n+(e.key === "ArrowLeft" ? -2 : 2)));
                } }} />
              {pane(right,"right")}
            </div>
          </> : renderTodo(page))}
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
