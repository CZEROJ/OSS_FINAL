import { useContext, useEffect, useState } from "react";
import { formatElapsed, studyTotals } from "../data/studyTimer";
import { Context } from "./context/TodoContext";
import { completionMessage, statsForMonth, statsForWeek, weekLabel } from "../data/stats";
import { Segments } from "./ui";
import "./Stats.css";

const days = ["월", "화", "수", "목", "금", "토", "일"];

function displayDate(date, showYear) {
  const [year, month, day] = date.split("-").map(Number);
  return `${showYear ? `${year}.` : ""}${month}.${day}`;
}

function CompletionChart({ bars, label, monthly }) {
  const peak = Math.max(...bars.map(bar => bar.count), 1);
  const leaders = bars.filter(bar => bar.count === peak).map(bar => bar.label);
  const summary = monthly
    ? leaders.length ? `${leaders.join(", ")}의 완료 건수가 가장 많습니다.` : `${label}에 완료된 할 일이 없습니다.`
    : completionMessage(leaders, label);

  return <section className="card stats-chart">
    <h2>{monthly ? "주차별 할 일 완료 현황" : "요일별 할 일 완료 현황"}</h2>
    <ul className="stats-bars" style={{ "--stats-bar-count": bars.length }}
      aria-label={monthly ? "배정일 기준 주차별 완료 건수" : "배정일 기준 요일별 완료 건수"}>
      {bars.map(({ label: name, count }) => <li className="stats-bar-slot" key={name}>
        <div className={count === peak ? "stats-bar peak" : "stats-bar"}
          style={{ height: `${count / peak * 67}%` }} aria-hidden="true" />
        <small>{name}</small>
        <span>{count}개</span>
      </li>)}
    </ul>
    <footer>{summary}</footer>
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

const sessionDate = new Intl.DateTimeFormat("ko-KR", { timeZone:"Asia/Seoul", year:"2-digit", month:"2-digit", day:"2-digit" });
const sessionTime = new Intl.DateTimeFormat("ko-KR", { timeZone:"Asia/Seoul", hour:"2-digit", minute:"2-digit", hourCycle:"h23" });

function StudyMetrics({ study, onDeleteSession, onEditSession }) {
  const [editing, setEditing] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);
  const totals = studyTotals(study, now);
  return <section className="study-summary" aria-label="순공시간">
    <div>
      <h2>순공시간</h2>
      <dl className="study-metrics">
        <div><dt>이번 주</dt><dd>{formatElapsed(totals.week)}</dd></div>
        <div><dt>오늘</dt><dd>{formatElapsed(totals.today)}</dd></div>
      </dl>
    </div>
    <div className="study-history" role="region" aria-label="순공 기록" tabIndex={0}>
      {study.started !== null && <p>측정 중 · {sessionTime.format(study.started)} 시작</p>}
      {study.sessions.length ? <ul>{study.sessions.map((session, index) => {
        const [start, end, duration = end - start] = session;
        const from = sessionDate.format(start);
        const to = sessionDate.format(end);
        return <li key={start + "-" + index}>
          <span>{from} {sessionTime.format(start)} – {from !== to && to + " "}{sessionTime.format(end)}</span>
          {editing === session ? <input className="study-edit" aria-label="순공시간 (시:분:초)" autoFocus required
            pattern="[0-9]{1,9}:[0-5][0-9]:[0-5][0-9]" defaultValue={formatElapsed(duration)}
            onFocus={e => e.target.select()} onBlur={({ currentTarget: input }) => {
              if (input.validity.valid && input.value !== formatElapsed(duration)) {
                const [h, m, s] = input.value.split(":").map(Number);
                onEditSession(session, (h * 3600 + m * 60 + s) * 1000);
              }
              setEditing(null);
            }} onKeyDown={e => {
              if (e.key === "Escape") e.currentTarget.value = formatElapsed(duration);
              else if (e.key !== "Enter" || !e.currentTarget.reportValidity()) return;
              e.currentTarget.blur();
            }} /> : <button type="button" className="study-duration" aria-label={formatElapsed(duration) + " 순공시간 수정"}
            onClick={() => setEditing(session)}>{formatElapsed(duration)}</button>}
          <button type="button" aria-label={from + " " + sessionTime.format(start) + " 순공 기록 삭제"} onClick={() => onDeleteSession(session)}>삭제</button>
        </li>;
      }).reverse()}</ul> : <p>저장된 순공 기록이 없어요.</p>}
    </div>
  </section>;
}

export function Stats({ study, onDeleteSession, onEditSession }) {
  const { todos } = useContext(Context);
  const [view, setView] = useState("week");
  const [offsets, setOffsets] = useState({ week: 0, month: 0 });
  const monthly = view === "month";
  const offset = offsets[view];
  const stats = monthly ? statsForMonth(todos, offset) : statsForWeek(todos, offset);
  const { dates, overall } = stats;
  const summary = monthly ? stats.month : stats.week;
  const first = dates[0];
  const last = dates.at(-1);
  const [year, month] = first.split("-").map(Number);
  const label = monthly ? year + "년 " + month + "월" : weekLabel(offset);
  const unit = monthly ? "달" : "주";
  const bars = monthly
    ? stats.weeks.map(({ start, end, count }) => {
      const from = Number(start.slice(-2));
      const to = Number(end.slice(-2));
      return { label: from === to ? from + "일" : from + "–" + to + "일", count };
    })
    : stats.counts.map((count, index) => ({ label: days[index], count }));

  function navigate(step) {
    setOffsets(previous => ({ ...previous, [view]: previous[view] + step }));
  }

  const metrics = [
    [`${label} 전체 할 일`, summary.total],
    [`${label} 완료`, summary.completed],
    [`${label} 미완료`, summary.pending],
  ];

  return <>
    <header className="view-heading stats-heading">
      <Segments underline label="통계 기간 단위" options={["week", "month"]} labels={["주간", "월별"]} selected={view} onChange={setView} />
      <div className="period-navigation">
        <button type="button" aria-label={"이전 " + unit} onClick={() => navigate(-1)}>‹</button>
        <div className="stats-period" aria-live="polite">
          <b>{label}</b>
          <span>{displayDate(first, !monthly)} ~ {displayDate(last, first.slice(0, 4) !== last.slice(0, 4))}</span>
        </div>
        <button type="button" aria-label={"다음 " + unit} onClick={() => navigate(1)}>›</button>
      </div>
    </header>
    <dl className="card metrics">
      {metrics.map(([name, count]) => <div className="metric" key={name}><dt>{name}</dt><dd>{count}개</dd></div>)}
    </dl>
    <div className="stats-charts">
    <CompletionChart bars={bars} label={label} monthly={monthly} />
    <div className="stats-completion-grid">
      <CompletionCard title={`할 일 완료율 (${label})`} summary={summary} />
      <CompletionCard title="전체 완료율" summary={overall} />
    </div>
    </div>
    <StudyMetrics study={study} onDeleteSession={onDeleteSession} onEditSession={onEditSession} />
  </>;
}
