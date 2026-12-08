import { useContext, useEffect, useEffectEvent, useState } from "react";
import { StickyToolbar } from "./StickyToolbar";
import { Segments } from "./ui";
import { TitlePreview } from "./TitlePreview";
import { RepoCover } from "./RepoCover";
import { Context } from "./context/TodoContext";

import { dateKey } from "../data/planner";
import spark from "../assets/gemini-spark.svg";
import "./LearningPages.css";

function useFeed(url) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, {signal:controller.signal}).then(async response => {
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw Error(data.error || "자료를 불러오지 못했어요.");
      return data;
    }).then(items => setResult({url, items})).catch(error => {
      if (!controller.signal.aborted) setResult({url, error:error.message});
    });
    return () => controller.abort();
  }, [url, attempt]);
  return { ...(result?.url === url ? result : {}), retry:() => { setResult(null); setAttempt(n => n+1); } };
}

const dueDate = new Intl.DateTimeFormat("ko-KR",{ timeZone:"Asia/Seoul",month:"numeric",day:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23" });

const dueTime = new Intl.DateTimeFormat("ko-KR", { timeZone:"Asia/Seoul", hour:"2-digit", minute:"2-digit", hourCycle:"h23" });

export function DeadlineCard({ item, board = false }) {
  return <div className="week-task deadline-row">
    {board && <small className="assignment-course">{item.course}</small>}
    <TitlePreview title={item.title} className="week-task-title">
    <small>{item.course}</small>
    <time dateTime={item.due}>{dueDate.format(new Date(item.due))} 마감</time>
    {item.submitted && <small>제출 완료</small>}
    {item.url && <a href={item.url} target="_blank" rel="noreferrer">LMS에서 보기</a>}
    </TitlePreview>
    <span className="deadline-marker" data-importance="high">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.75" aria-label="높은 중요도" role="img"><path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" /></svg>
      마감
      {board && <time dateTime={item.due}>{dueTime.format(new Date(item.due))}</time>}
    </span>
  </div>;
}

export function WeeklyAssignments({ dates, visible }) {
  const { assignments, syncDeadlines } = useContext(Context);
  const {items, error, retry} = useFeed("/api/assignments?week="+dates[0]);
  const sync = useEffectEvent(records => syncDeadlines(dates, records));
  useEffect(() => { if (items) sync(items); }, [items]);
  if (!visible) return null;
  const rows = assignments.filter(item => dates.includes(dateKey(new Date(item.due))))
    .sort((a,b) => Date.parse(a.due) - Date.parse(b.due));
  return <section className="weekly-assignments" aria-label="이번 주 과제 칸반 보드">
    {error && <p role="status">{error} <button onClick={retry}>다시 시도</button></p>}
    {!items && !error && !rows.length ? <p role="status">과제 불러오는 중…</p> :
      <div className="assignment-board" role="region" aria-label="월요일부터 일요일까지 과제 마감 일정" tabIndex={0}>{dates.map((date,index) => {
        const cards = rows.filter(item => dateKey(new Date(item.due)) === date);
        return <section key={date} className="assignment-lane">
          <h2>{["월","화","수","목","금","토","일"][index]} <time dateTime={date}>{date.slice(5).replace("-", ".")}</time>
            {index === 6 && <button type="button" className="assignment-refresh" onClick={retry} aria-label="과제 새로고침">↻</button>}
          </h2>
          {cards.map(item=><article key={item.id}>
            <DeadlineCard item={item} board />
          </article>)}
        </section>;
      })}</div>}
  </section>;
}

export function Trends({ bookmarks,setBookmarks,onStudy,onExplain,busy }) {
  const [tab,setTab] = useState("저장소");


  const {items,error,retry} = useFeed(tab === "북마크" ? null : "/api/trends?view="+(tab === "소식" ? "news" : "repos"));
  const rows = tab === "북마크" ? bookmarks : items;
  function toggle(item) {
    setBookmarks(previous=>previous.some(row=>row.url===item.url) ? previous.filter(row=>row.url!==item.url) : [item,...previous]);
  }
  return <section className="learning-page planner-content">
    <StickyToolbar className="trends-tools"><Segments underline label="트렌드 보기" options={["저장소","소식","북마크"]} selected={tab} onChange={setTab}/></StickyToolbar>
    {error ? <p role="status">{error} <button onClick={retry}>다시 시도</button></p> : !rows ? <p role="status">불러오는 중…</p> :
      <ul className={tab === "소식" ? "trends-list" : "trend-grid"}>{rows.map(item=>{
        const saved = bookmarks.some(row=>row.url === item.url);
        return <li key={item.url}><button type="button" className="trend-explain" disabled={busy} onClick={() => onExplain(item)} aria-label={item.title + " Gemini 설명"}><img src={spark} alt="" /></button>{/^https:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(item.url) && <RepoCover item={item} />}
          <div className="trend-copy"><small>{item.meta}</small><h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></h3>{item.description && <p>{item.description}</p>}</div>
          <div className="trend-actions"><button aria-label={item.title+" 북마크"} aria-pressed={saved} onClick={()=>toggle(item)}>{saved ? "★" : "☆"}</button>
            <button onClick={()=>onStudy(item)}>학습에 추가</button></div></li>;
      })}{!rows.length && tab !== "북마크" && <li>표시할 항목이 없어요.</li>}</ul>}
  </section>;
}
