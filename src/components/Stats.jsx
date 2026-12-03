import { useContext, useState } from "react";
import { Context } from "./context/TodoContext";
import { completionMessage, statsForWeek, weekLabel } from "../data/stats";
import { Icon } from "./ui";
import "./Stats.css";

const days = ["월", "화", "수", "목", "금", "토", "일"];

function displayDate(date, showYear) {
  const [year, month, day] = date.split("-").map(Number);
  return `${showYear ? `${year}.` : ""}${month}.${day}`;
}

function WeeklyChart({ counts, label }) {
  const peak = Math.max(...counts, 1);
  const topDays = days.filter((_, index) => counts[index] === peak);

  return <section className="card stats-chart">
    <h2>요일별 할 일 완료 현황</h2>
    <ul className="stats-bars" aria-label="배정일 기준 요일별 완료 건수">
      {counts.map((count, index) => <li className="stats-bar-slot" key={days[index]}>
        <div className={count === peak ? "stats-bar peak" : "stats-bar"}
          style={{ height: `${count / peak * 67}%` }} aria-hidden="true" />
        <small>{days[index]}</small>
        <span>{count}개</span>
      </li>)}
    </ul>
    <footer>{completionMessage(topDays, label)}</footer>
  </section>;
}
function CompletionCard({ title, summary }) {
  const { total, completed, pending, ratio } = summary;

  return <section className="card stats-completion">
    <h2>{title}</h2>
    <div className="stats-donut" style={{ "--stats-completion": `${ratio * 100}%` }}>
      <div className="stats-donut-label">
        <strong>{Math.round(ratio * 100)}%</strong>
        <span>{completed}개 / {total}개</span>
      </div>
    </div>
    <ul className="stats-legend">
      <li><span className="stats-swatch completed" aria-hidden="true" />완료 {completed}개</li>
      <li><span className="stats-swatch" aria-hidden="true" />미완료 {pending}개</li>
    </ul>
  </section>;
}

export function Stats() {
  const { todos } = useContext(Context);
  const [offset, setOffset] = useState(0);
  const { dates, week, overall, counts } = statsForWeek(todos, offset);
  const monday = dates[0];
  const sunday = dates.at(-1);
  const label = weekLabel(offset);
  const metrics = [
    [`${label} 전체 할 일`, week.total],
    [`${label} 완료`, week.completed],
    [`${label} 미완료`, week.pending],
  ];

  return <>
    <header className="view-heading stats-heading">
      <p>선택한 주에 배정된 할 일의 완료 상태를 확인하세요.</p>
      <div className="date-nav">
        <button type="button" aria-label="이전 주" onClick={() => setOffset(previous => previous - 1)}>‹</button>
        <div className="stats-period" aria-live="polite">
          <b>{label}</b>
          <span>{displayDate(monday, true)} ~ {displayDate(sunday, monday.slice(0, 4) !== sunday.slice(0, 4))}</span>
        </div>
        <button type="button" aria-label="다음 주" onClick={() => setOffset(previous => previous + 1)}>›</button>
      </div>
    </header>
    <dl className="card metrics">
      {metrics.map(([name, count]) => <div className="metric" key={name}><dt>{name}</dt><dd>{count}개</dd></div>)}
    </dl>
    <WeeklyChart counts={counts} label={label} />
    <div className="stats-completion-grid">
      <CompletionCard title={`할 일 완료율 (${label})`} summary={week} />
      <CompletionCard title="전체 완료율" summary={overall} />
    </div>
    <a className="soft stats-todo-link" href="#todo">
      <Icon name="todo-2" />
      <span className="stats-todo-copy">
        <strong>Todo로 이동</strong>
        <span>할 일을 확인하고 관리하세요.</span>
      </span>
      <svg className="stats-todo-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 12h15m-6-6 6 6-6 6" />
      </svg>
    </a>
  </>;
}
