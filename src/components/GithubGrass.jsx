import { useEffect, useState } from "react";
import initial from "../data/github-czeroj.json";
import "./GithubGrass.css";

export function GithubGrass({ login, today }) {
  const fallback = login.toLowerCase() === "czeroj" ? initial : null;
  const [result, setResult] = useState(fallback);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/contributions?login=" + encodeURIComponent(login), { signal: controller.signal });
        if (!response.ok) throw new Error("Unavailable");
        const data = await response.json();
        setResult(data);
        setFailed(Boolean(data.stale));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, 3600000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [login]);

  const lookup = new Map(result?.days.map(day => [day.date, day]));
  const [year, month] = today.split("-").map(Number);
  const months = [-2, -1, 0].map(offset => {
    const start = new Date(Date.UTC(year, month - 1 + offset, 1));
    const last = offset === 0 ? Number(today.slice(-2)) : new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
    const prefix = start.toISOString().slice(0, 7);
    const dates = Array.from({ length: last }, (_, i) => prefix + "-" + String(i + 1).padStart(2, "0"));
    return { start, prefix, dates };
  });
  return <section className="github-grass" aria-label="GitHub 기여 달력">
    <a href={`https://github.com/${login}`} target="_blank" rel="noreferrer">@{login} ↗</a>
    {result ? <>
      {months.map(({ start, prefix, dates }) => <div className="grass-month" key={prefix}>
        <strong>{start.getUTCMonth() + 1}월</strong>
        <div className="grass-grid">
        {Array.from("일월화수목금토", day => <small key={day}>{day}</small>)}
        {dates.map((date, i) => {
          const day = lookup.get(date);
          const label = date + (day ? ` · 기여 ${day.count}회` : " · 미집계");
          return <span key={date} data-level={day?.level} title={label} role="img" aria-label={label}
            style={i === 0 ? { gridColumnStart: start.getUTCDay() + 1 } : undefined} aria-current={date === today ? "date" : undefined} />;
        })}
        </div>
      </div>)}
    </> : <p role="status">{failed ? "공개 기여 기록을 불러오지 못했어요." : "기여 기록을 불러오는 중…"}</p>}
  </section>;
}
