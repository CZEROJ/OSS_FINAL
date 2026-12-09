import { useEffect, useRef, useState } from "react";
import { useStoredState } from "./useStoredState";
import "./SidebarClock.css";
import { formatElapsed } from "../data/studyTimer";

const digital = new Intl.DateTimeFormat("ko-KR", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

const faces = ["Classic", "Digital", "Dress Watch", "Flip Clock", "Station", "Vinyl"];
const pair = number => String(number).padStart(2, "0");
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const segmentPaths = [
  "4,1 14,1 16,3 14,5 4,5 2,3", "15,5 17,3 17,14 15,16 13,14 13,7",
  "15,17 17,19 17,30 15,32 13,30 13,19", "4,30 13,30 15,32 13,34 4,34 2,32",
  "2,17 4,19 4,29 2,31 0,29 0,19", "2,4 4,6 4,14 2,16 0,14 0,6",
  "4,15 13,15 15,17 13,19 4,19 2,17",
];
const digitSegments = ["012345", "12", "01643", "01623", "5612", "05623", "056432", "012", "0123456", "015623"];

function DigitalFace({ now }) {
  const digits = pair(now.getHours()) + pair(now.getMinutes()) + pair(now.getSeconds());
  return <div className="digital-case" aria-hidden="true">
    <div className="digital-glass">
      <div className="digital-calendar"><span>{weekday.format(now)}</span><span>{pair(now.getMonth() + 1)} / {pair(now.getDate())}</span></div>
      <svg viewBox="0 0 116 38" className="digital-readout">
        {[...digits].map((digit, i) => {
          const offset = i < 2 ? i * 20 : 48 + (i - 2) * 20;
          const transform = i < 4 ? `translate(${offset} 2)` : `translate(${91 + (i - 4) * 12} 17) scale(.55)`;
          return <g key={i} transform={transform}>{segmentPaths.map((points, j) =>
            <polygon key={j} points={points} fill="currentColor"
              opacity={digitSegments[Number(digit)].includes(String(j)) ? 1 : .055} />)}</g>;
        })}
        <g fill="currentColor"><circle cx="42" cy="13" r="1.8"/><circle cx="42" cy="26" r="1.8"/></g>
      </svg>
    </div>
  </div>;
}

function FlipFace({ now }) {
  return <div className="flip-face" aria-hidden="true">
    <span>{pair(now.getHours())}</span><span>{pair(now.getMinutes())}</span>
  </div>;
}

export function SidebarClock({ study, controlStudy }) {
  const running = study.started !== null;
  const timing = running || study.elapsed > 0;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const [saved, setSaved] = useStoredState("planner-clock-face", 0);
  const face = faces[saved] ? saved : 0;
  const swipe = useRef(null);
  const change = step => setSaved((face + step + faces.length) % faces.length);
  const dress = face === 2;
  const station = face === 4;
  const vinyl = face === 5;
  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = now.getHours() % 12 + minutes / 60;
  return <div className="sidebar-clock">
    <div className="clock-stage" data-dress={dress} data-station={station} data-vinyl={vinyl}
      onTouchStart={e => { swipe.current = e.touches[0].clientX; }}
      onTouchCancel={() => { swipe.current = null; }}
      onTouchEnd={e => {
        const distance = e.changedTouches[0].clientX - swipe.current;
        if (swipe.current !== null && Math.abs(distance) > 32) change(distance < 0 ? 1 : -1);
        swipe.current = null;
      }}>
    {face === 1 ? <DigitalFace now={now} /> : face === 3 ? <FlipFace now={now} /> : <>
    <svg viewBox="0 0 160 160" aria-hidden="true">
      <circle cx="80" cy="80" r="74" fill="var(--dial, var(--surface))" stroke="var(--rim, var(--border))" strokeWidth={dress ? 4 : 1} />
      {vinyl && <g>
        {[33, 36, 40, 44, 47, 51, 55, 58, 62, 66, 69].map(r =>
          <circle key={r} cx="80" cy="80" r={r} fill="none" stroke="#414444" strokeWidth=".8" />)}
        <path d="M30 37a66 66 0 0 1 30-20m41 124a65 65 0 0 0 32-24" fill="none" stroke="#69706f" strokeWidth="2" />
        <circle cx="80" cy="80" r="26" fill="#ac5a43" />
        <path d="M55 87h50a26 26 0 0 1-50 0" fill="#823e33" />
      </g>}
      {dress && <g fill="var(--rim)" fontFamily="Georgia, serif" textAnchor="middle" fontSize="14">
        <circle cx="80" cy="80" r="69" fill="none" stroke="var(--rim)" strokeWidth=".65"/>
        <text x="80" y="43">XII</text><text x="125" y="85">III</text><text x="80" y="129">VI</text><text x="36" y="85">IX</text>
      </g>}
      {station && Array.from({ length:60 }, (_, i) => i % 5 !== 0 &&
        <path key={i} d="M80 14v3" transform={`rotate(${i * 6} 80 80)`} stroke="#535852" />)}
      {!vinyl && Array.from({ length: 12 }, (_, i) => {
        const major = i % 3 === 0;
        return <path key={i} d={major ? "M80 15v8" : "M80 15v4"} transform={`rotate(${i * 30} 80 80)`}
          stroke={station ? "var(--hands)" : dress ? "var(--rim)" : major ? "var(--ink)" : "var(--muted)"} strokeWidth={station ? 4 : major ? 2.4 : 1.4} strokeLinecap={station ? "square" : "round"} />;
      })}
      {vinyl ? <g strokeLinecap="round" strokeLinejoin="round">
        <circle cx="80" cy="80" r="3" fill="#d5d0c5" />
        <circle cx="137" cy="21" r="10" fill="#343939" stroke="#a4aba8" strokeWidth="2" />
        <path d="m137 21-6 47-12 14" fill="none" stroke="#141716" strokeWidth="7" />
        <path d="m137 21-6 47-12 14" fill="none" stroke="#c6ceca" strokeWidth="4" />
        <circle cx="137" cy="21" r="4" fill="#747c78" />
        <g transform="translate(120 81) rotate(40)">
          <rect x="-4" y="-3" width="8" height="14" rx="1.5" fill="#424a46" stroke="#c6ceca" />
          <path d="M-2 11h4l-2 4z" fill="#f0b28d" />
        </g>
      </g> : <g strokeLinecap="round">
        <path d="M80 80V47" transform={`rotate(${hours * 30} 80 80)`} stroke="var(--hands, var(--ink))" strokeWidth="5" />
        <path d="M80 80V30" transform={`rotate(${minutes * 6} 80 80)`} stroke="var(--hands, var(--ink))" strokeWidth="3" />
        <path d="M80 92V18" transform={`rotate(${seconds * 6} 80 80)`}
          stroke="var(--second, var(--rim, var(--brand-accent)))" strokeWidth="1.5" strokeLinecap="round" />
        {station && <circle cx="80" cy="32" r="4" fill="var(--second)" transform={`rotate(${seconds * 6} 80 80)`} />}
        <circle cx="80" cy="80" r="3" fill="var(--rim, var(--brand-accent))" />
      </g>}
    </svg>
    </>}</div>
    <div className="clock-selector">
      <button type="button" aria-label="이전 시계 디자인" onClick={() => change(-1)}>‹</button>
      <span lang="en" aria-live="polite">{faces[face]}</span>
      <button type="button" aria-label="다음 시계 디자인" onClick={() => change(1)}>›</button>
    </div>
    <div className="study-clock-readout">
      {timing ? <span role="timer" aria-label="순공 경과 시간">{formatElapsed(study.elapsed + (running ? Math.max(0, now.getTime() - study.started) : 0))}</span>
        : <time dateTime={now.toISOString()}>{digital.format(now)}</time>}
    </div>
    <div className="study-controls" role="group" aria-label="순공 타이머">
      <button type="button" disabled={running} onClick={() => controlStudy("start")}>시작</button>
      <button type="button" disabled={!running} onClick={() => controlStudy("pause")}>일시 중지</button>
      <button type="button" disabled={!timing} onClick={() => controlStudy("stop")}>멈춤</button>
    </div>
  </div>;
}
