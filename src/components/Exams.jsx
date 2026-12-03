import { Fragment, useState } from "react";
import { useStoredState } from "./useStoredState";
import { useQnetSync } from "./useQnetSync";
import { Segments } from "./ui";
import { dateKey, dDay } from "../data/planner";
import { registrationEvents } from "../../shared/qnetEvents.js";

const pageSize = 10;
const tabs = ["남은 일정", "전체 일정", "관심 목록"];

function ScheduleDates({ dates }) {
  const { start, end } = dates ?? {};
  const first = start || end;
  return <div className="exam-date-range">
    {first ? <time dateTime={first}>{first}</time> : <span className="muted">미등록</span>}
    {start && end && start !== end && <> ~ <time dateTime={end}>{end}</time></>}
  </div>;
}

export function Exams({ events, setEvents }) {
  const { status, retry } = useQnetSync(setEvents);
  const [eventEdits] = useStoredState("planner-calendar-event-edits", {});
  const [favorites, setFavorites] = useStoredState("planner-favorites", []);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState(tabs[0]);
  const [sort, setSort] = useState("날짜순");
  const [page, setPage] = useState(1);
  const today = dateKey(new Date());
  const periods = new Map();
  for (const event of registrationEvents(events)) {
    if (event.source !== "qnet" || eventEdits[event.id]?.hidden) continue;
    const id = event.id.replace(/-(start|end)$/, "");
    const period = periods.get(id) || { id, name: event.title.replace(/ (시작|마감)$/, ""), host: "한국산업인력공단 (Q-Net)" };
    if (event.phase.endsWith("-end")) {
      period.end = event.date;
    } else {
      period.start = event.date;
    }
    period.examDates ??= event.examDates;
    period.resultDates ??= event.resultDates;
    periods.set(id, period);
  }
  const all = Array.from(periods.values(), period => ({
    ...period, date: period.end || period.start, deadline: !!period.end,
    kind: period.start && period.end ? "접수 기간" : period.end ? "접수 마감" : "접수 시작",
  }));
  const idsFor = exam => [exam.id, exam.id + "-start", exam.id + "-end"];
  const isFavorite = exam => idsFor(exam).some(id => favorites.includes(id));
  const interest = all.filter(isFavorite);
  const remaining = all.filter(exam => exam.date && exam.date >= today);
  const tabRows = tab === "남은 일정" ? remaining : tab === "전체 일정" ? all : interest;
  const shown = tabRows
    .filter(exam => `${exam.name} ${exam.host}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => sort === "이름순" ? a.name.localeCompare(b.name, "ko") : (a.date || "9999").localeCompare(b.date || "9999"));
  let emptyMessage = "";
  if (status === "success") {
    if (tab === "남은 일정" && !remaining.length) emptyMessage = "예정된 접수 일정이 없습니다.";
    else emptyMessage = all.length ? "조건에 맞는 일정이 없습니다." : "접수 일정이 없습니다.";
  }

  const pageCount = Math.max(1, Math.ceil(shown.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const windowStart = Math.max(2, Math.min(currentPage - 1, pageCount - 3));
  const pageNumbers = [1, ...[windowStart, windowStart + 1, windowStart + 2].filter(n => n < pageCount), pageCount];
  const start = (currentPage - 1) * pageSize;
  const pageRows = shown.slice(start, start + pageSize);

  function toggle(exam) {
    const ids = idsFor(exam);
    setFavorites(previous => ids.some(id => previous.includes(id)) ? previous.filter(value => !ids.includes(value)) : [...previous, exam.id]);
  }
  return <>
    {status !== "success" && <div className="inline" role="status">
      {status === "loading" ? "Q-Net 일정을 불러오는 중입니다." : <>Q-Net 접수 일정을 모두 불러오지 못했습니다. <button className="soft" onClick={retry}>다시 불러오기</button></>}
    </div>}
    <div className="exams-tools">
      <Segments label="자격증 보기" options={tabs} selected={tab} onChange={value => { setTab(value); setPage(1); }} />
      <div className="inline exam-filters">
        <input type="search" aria-label="자격증 검색" placeholder="자격증 또는 주관사 검색" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
        <select aria-label="일정 정렬" value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}><option>날짜순</option><option>이름순</option></select>
      </div>
    </div>
    <div className="card table-wrap exams-table">
      <div className="exams-table-scroll" role="region" aria-label="자격증 일정 표" tabIndex={0}>
        <table aria-label="자격증 일정">
          <thead><tr>{["자격증명", "원서접수 기간", "시험일", "합격자 발표일", "관리"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{pageRows.map(exam => <tr key={exam.id}>
            <td><div className="exam-name">
              <button className="bookmark" aria-label={`${exam.name} 관심 등록`} aria-pressed={isFavorite(exam)} onClick={() => toggle(exam)}>{isFavorite(exam) ? "★" : "☆"}</button>
              <div><h3>{exam.name}</h3><small>{exam.host || "주관사 미등록"}</small></div>
            </div></td>
            <td>
              <div className="schedule-date">
                <div className="schedule-date-heading">
                  <span className={exam.deadline ? "deadline-label" : "muted"}>{exam.kind}</span>
                  <span className="pill">{dDay(exam.date, today)}</span>
                </div>
                <div>
                  {exam.start && exam.end && <><time dateTime={exam.start}>{exam.start}</time> ~ </>}
                  {exam.date ? <time dateTime={exam.date}>{exam.date}</time> : "미등록"}
                </div>
              </div>
            </td>
            <td><ScheduleDates dates={exam.examDates} /></td>
            <td><ScheduleDates dates={exam.resultDates} /></td>
            <td><a className="soft" href={`#calendar?date=${exam.date}`}>Open Calendar</a></td>
          </tr>)}</tbody>
        </table>
      </div>
      <footer><span>{shown.length ? `총 ${shown.length}건 · 관심 ${interest.length}건` : emptyMessage}</span></footer>
    </div>
    {pageCount > 1 && <nav className="exam-pagination" aria-label="자격증 일정 페이지">
      <button className="page-arrow" aria-label="이전 페이지" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button>
      {pageNumbers.map((n, i) => <Fragment key={n}>
        {n - pageNumbers[i - 1] > 1 && <span aria-hidden="true">…</span>}
        <button aria-label={n + "페이지"} aria-current={n === currentPage ? "page" : undefined} onClick={() => setPage(n)}>{n}</button>
      </Fragment>)}
      <button className="page-arrow" aria-label="다음 페이지" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>›</button>
    </nav>}
  </>;
}
