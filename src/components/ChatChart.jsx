import { formatElapsed } from "../data/studyTimer";
import "./ChatChart.css";

const levels = { high: "높음", medium: "보통", low: "낮음", normal: "일반" };

function Bars({ chart }) {
  const peak = Math.max(1, ...chart.counts);
  const title = chart.topic === "assignments" ? "요일별 마감" : chart.monthly ? "주차별 완료" : "요일별 완료";
  return <>
    <strong>{title}</strong>
    <div className="chat-bars">
      {chart.counts.map((count, index) => {
        const label = chart.monthly ? (index + 1) + "주" : "월화수목금토일"[index];
        return <div key={label}>
          <span>{count}</span>
          <div aria-hidden="true" style={{ height: count / peak * 40 }} />
          <span>{label}</span>
        </div>;
      })}
    </div>
  </>;
}

export function ChatChart({ chart }) {
  if (chart.topic === "study") return <figure className="chat-chart">
    <figcaption>공부 시간</figcaption>
    {["today", "week"].map(key => <div key={key}>
      <div className="chat-metric"><span>{key === "today" ? "오늘" : "이번 주 누적"}</span>
        <strong>{formatElapsed(chart[key])}</strong></div>
      <div className="chat-meter" aria-hidden="true"><div style={{ width: chart[key] / Math.max(1, chart.week) * 100 + "%" }} /></div>
    </div>)}
  </figure>;

  const assignments = chart.topic === "assignments";
  const { total, completed } = chart;
  const percent = total ? Math.round(completed / total * 100) : 0;
  return <figure className="chat-chart">
    <figcaption>{chart.period} {assignments ? "LMS 과제" : "할 일"} · {total}건</figcaption>
    {total > 0 && <>
      <div className="chat-metric">
        <div className="chat-ring" style={{ "--progress": percent + "%" }}>{percent}%</div>
        <div>{assignments ? "제출" : "완료"} <strong>{completed}건</strong></div>
        <div>{assignments ? "미제출" : "남음"} <strong>{total - completed}건</strong></div>
      </div>
      {chart.levels ? <div className="chat-levels">
        {Object.entries(chart.levels).map(([level, count]) =>
          <span key={level} data-level={level}>{levels[level]} {count}건</span>)}
      </div> : chart.counts && <Bars chart={chart} />}
      {!!chart.deadlines?.length && <div className="chat-deadlines">
        <strong>다가오는 마감</strong>
        {chart.deadlines.map(({ title, label, date }, index) =>
          <div key={index}><strong>{label}</strong><span>{date}</span><span>{title}</span></div>)}
      </div>}
    </>}
  </figure>;
}
