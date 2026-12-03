import { useEffect, useState } from "react";
import "./SidebarClock.css";

const digital = new Intl.DateTimeFormat("ko-KR", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

export function SidebarClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = now.getHours() % 12 + minutes / 60;
  return <div className="sidebar-clock">
    <svg viewBox="0 0 160 160" aria-hidden="true">
      <circle cx="80" cy="80" r="74" fill="var(--surface)" stroke="var(--border)" />
      {Array.from({ length: 12 }, (_, i) => {
        const major = i % 3 === 0;
        return <path key={i} d={major ? "M80 15v8" : "M80 15v4"} transform={`rotate(${i * 30} 80 80)`}
          stroke={major ? "var(--ink)" : "var(--muted)"} strokeWidth={major ? 2.4 : 1.4} strokeLinecap="round" />;
      })}
      <g strokeLinecap="round">
        <path d="M80 80V47" transform={`rotate(${hours * 30} 80 80)`} stroke="var(--ink)" strokeWidth="5" />
        <path d="M80 80V30" transform={`rotate(${minutes * 6} 80 80)`} stroke="var(--ink)" strokeWidth="3" />
        <path d="M80 92V18" transform={`rotate(${seconds * 6} 80 80)`}
          stroke="var(--brand-accent)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="80" cy="80" r="3" fill="var(--brand-accent)" />
      </g>
    </svg>
    <time dateTime={now.toISOString()} aria-label={`현재 시간 ${digital.format(now)}`}>{digital.format(now)}</time>
  </div>;
}
