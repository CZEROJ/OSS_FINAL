import { useEffect, useRef, useState } from "react";
import spark from "../assets/gemini-spark.svg";
import { AssistantDock } from "./AssistantDock";
import { ChatChart } from "./ChatChart";
import "./WeekAssistant.css";

const bullet = /^\s*[•*-]\s+/;

function Summary({ lines }) {
  return <div className="week-chat-summary">
    <p>{lines[0]}</p>
    <ul>{lines.slice(1).map((line, index) => {
      const item = line.replace(bullet, "");
      const split = item.indexOf(" — ");
      return <li key={index}>{split > 0
        ? <><strong>{item.slice(0, split)}</strong> {item.slice(split + 3)}</>
        : item}</li>;
    })}</ul>
  </div>;
}

function ChatReply({ turn, log }) {
  const visual = useRef(null);
  const [animate] = useState(() => turn.status === "pending" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const lines = turn.status === "done" ? turn.reply.split(/\r?\n/).filter(line => line.trim()) : [];
  const summary = lines.length > 1 && !bullet.test(lines[0]) && lines.slice(1).every(line => bullet.test(line));
  const reveal = animate && turn.status === "done" && !summary && !turn.chart;
  useEffect(() => {
    if (!reveal) return;
    const letters = Array.from(turn.reply);
    const duration = Math.min(2600, letters.length * 16);
    const start = performance.now();
    let frame;
    function draw(now) {
      const panel = log.current;
      const follow = panel && panel.scrollHeight - panel.scrollTop - panel.clientHeight < 32;
      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      visual.current.textContent = letters.slice(0, Math.ceil(progress * letters.length)).join("");
      if (follow) panel.scrollTop = panel.scrollHeight;
      if (progress < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reveal, turn.reply, log]);
  if (summary) return <Summary lines={lines} />;
  return <p data-status={turn.status}>{turn.status === "pending"
    ? <>응답을 준비하고 있어요<span className="week-chat-dots" aria-hidden="true">…</span></>
    : reveal ? <><span className="week-chat-sr">{turn.reply}</span><span ref={visual} aria-hidden="true" /></> : turn.reply}</p>;
}

export function WeekAssistant({ agent, open, setOpen }) {
  const turns = agent.turns;
  const [input, setInput] = useState("");
  const launcher = useRef(null);
  const composer = useRef(null);
  const log = useRef(null);
  const latest = agent.turns.at(-1);

  useEffect(() => {
    if (open) composer.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, latest]);

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }
  function submit(event) {
    event.preventDefault();
    if (agent.ask(input)) setInput("");
    composer.current?.focus();
  }

  return <AssistantDock open={open} launcher={launcher} onToggle={() => open ? close() : setOpen(true)}>
    <section id="week-assistant-panel" className="week-chat" role="dialog" aria-labelledby="week-chat-heading">
      <header className="week-chat-header">
        <h2 id="week-chat-heading"><img src={spark} alt="" />Gemini</h2>
        <button type="button" className="week-chat-close" aria-label="대화 닫기" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11m0-11-11 11" /></svg>
        </button>
      </header>
      <div ref={log} className="week-chat-log" role="log" aria-label="Gemini 대화" aria-live="polite" aria-relevant="additions text">
        {!turns.length && <div className="week-chat-empty">
          <img src={spark} alt="" /><p>이번 주 할 일, 어떻게 정리할까요?</p>
        </div>}
        {turns.map(turn => <div key={turn.id} className="week-chat-turn">
          <p className="week-chat-user" aria-label="나">{turn.message}</p>
          <div className="week-chat-answer">
            <img src={spark} alt="Gemini" />
            <div>
              <ChatReply turn={turn} log={log} />
              {turn.chart && <ChatChart chart={turn.chart} />}
              {!!turn.changes?.length && <small>Todo 변경 {turn.changes.length}건</small>}
            </div>
          </div>
        </div>)}
      </div>
      <form className="week-chat-form" onSubmit={submit}>
        <textarea ref={composer} rows="1" maxLength={8000} aria-label="Gemini에게 메시지" placeholder="Gemini에게 메시지"
          value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
              event.preventDefault();
              if (!agent.busy) event.currentTarget.form.requestSubmit();
            }
          }} />
        {agent.busy
          ? <button type="button" aria-label="응답 중단" onClick={agent.cancel}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none" /></svg></button>
          : <button type="submit" aria-label="메시지 보내기" disabled={!input.trim()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg></button>}
      </form>
    </section>
  </AssistantDock>;
}
