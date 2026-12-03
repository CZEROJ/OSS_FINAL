import { useContext, useState } from "react";
import { Context } from "./context/TodoContext";
import { weeklyCounts, weekStart } from "../data/planner";

export function Stats() {
  const { todos } = useContext(Context);
  const [offset, setOffset] = useState(0);
  const monday = weekStart(offset);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const chart = weeklyCounts(todos, monday);
  const weeklyCompleted = chart.reduce((sum, count) => sum + count, 0);
  const completed = todos.filter(todo => todo.isCompleted).length;
  const pending = todos.length - completed;
  const percent = todos.length ? Math.round(completed / todos.length * 100) : 0;
  const peak = Math.max(...chart, 1);
  const days = ["월", "화", "수", "목", "금", "토", "일"];
  const topDays = chart.flatMap((count, index) => count === peak ? [days[index]] : []);
  const metrics = [["선택 주 완료", `${weeklyCompleted}개`], ["현재 진행 중", `${pending}개`], ["전체 완료율", `${percent}%`, `전체 ${todos.length}개 중 ${completed}개 완료`]];
  return <>
    <header className="view-heading"><div><p className="stats-description">한 주 동안 완료한 할 일과 현재 진행률을 확인하세요.</p></div><div className="date-nav"><button aria-label="이전 주" onClick={() => setOffset(previous => previous - 1)}>‹</button><b>{monday.getFullYear()}.{monday.getMonth() + 1}.{monday.getDate()} ~ {sunday.getMonth() + 1}.{sunday.getDate()}</b><button aria-label="다음 주" onClick={() => setOffset(previous => previous + 1)}>›</button></div></header>
    <dl className="card metrics">{metrics.map(([label, value, detail]) => <div className="metric" key={label}><dt>{label}</dt><dd>{value}</dd>{detail && <dd className="metric-detail">{detail}</dd>}</div>)}</dl>
    <section className="card chart"><h2>요일별 완료한 할 일</h2><ul className="bars" aria-label="요일별 완료 수">{chart.map((count, index) => <li className="bar-slot" key={days[index]}><div className={`bar ${count === peak ? "peak" : ""}`} aria-hidden="true" style={{ height: `${count / peak * 67}%` }} /><small>{days[index]}</small><span>{count}개</span></li>)}</ul><footer>{topDays.length ? `${topDays.join(", ")}요일에 가장 많이 완료했습니다 (각 ${peak}개).` : "선택한 주의 완료 기록이 없습니다."}</footer></section>
    <a className="agenda-link" href="#home">Today로 이동 →</a>
  </>;
}
