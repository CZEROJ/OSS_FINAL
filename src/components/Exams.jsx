import { Fragment, useState } from "react";


import { StickyToolbar } from "./StickyToolbar";
import { Segments } from "./ui";
import { dateKey, dDay, formatTodoDate } from "../data/planner";


const pageSize = 10;
const tabs = ["전체 일정", "남은 일정", "관심 목록"];

function ScheduleDates({ dates }) {
  const { start, end } = dates ?? {};
  const first = start || end;
  return <div className="exam-date-range">
    {first ? <time dateTime={first}>{formatTodoDate(first)}</time> : <span className="muted">미등록</span>}
    {start && end && start !== end && <> – <time dateTime={end}>{formatTodoDate(end)}</time></>}
  </div>;
}

export function Exams({ all, status, retry, favorites, setFavorites }) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("전체 일정");
  const [sort, setSort] = useState("날짜순");
  const [page, setPage] = useState(1);
  const today = dateKey(new Date());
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
    <StickyToolbar className="exams-tools">
      <div className="exam-view-tools">
        <Segments underline label="자격증 보기" options={tabs} selected={tab} onChange={value => { setTab(value); setPage(1); }} />
        <button type="button" className="exam-refresh" aria-label="자격증 일정 새로고침" onClick={retry} disabled={status === "loading"}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 5v5h-5M19.6 10a8 8 0 1 0-.8 6" />
          </svg>
        </button>
      </div>
      <div className="exam-filters">
        <label className="exam-search">
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
          <input type="search" aria-label="자격증 검색" placeholder="자격증 또는 주관사 검색" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
        </label>
        <Segments underline label="일정 정렬" options={["날짜순", "이름순"]} selected={sort} onChange={value => { setSort(value); setPage(1); }} />
      </div>
    </StickyToolbar>
    <div className="card table-wrap exams-table">
      <div className="exams-table-scroll" role="region" aria-label="자격증 접수 일정" tabIndex={0}>
        <table aria-label="자격증 일정">
          <thead><tr>{["자격증명", "원서접수 기간", "시험일", "합격 발표일"].map(label =>
            <th key={label} scope="col" colSpan={label === "원서접수 기간" ? 2 : 1}>{label}</th>)}</tr></thead>
          <tbody>{pageRows.map(exam => {
            const parts = exam.name.match(/^(.+) · (.+) · (필기|실기) 원서접수$/);
            const monthUrl = exam.date ? `#todo?view=month&date=${exam.date}` : null;
            return <tr key={exam.id} className={monthUrl ? "exam-linked-row" : undefined}
              onClick={event => {
                if (monthUrl && !event.target.closest("a, button")) window.location.hash = monthUrl;
              }}>
              <td><div className="exam-name">
                <button className="bookmark" aria-label={exam.name + " 관심 등록"} aria-pressed={isFavorite(exam)}
                  onClick={() => toggle(exam)}>{isFavorite(exam) ? "★" : "☆"}</button>
                <div><strong>{monthUrl
                  ? <a href={monthUrl} aria-label={exam.name + " 월간 캘린더에서 보기"}>{parts ? parts[1] : exam.name}</a>
                  : parts ? parts[1] : exam.name}</strong>
                  {parts && <small>{parts[2]} · {parts[3]}</small>}
                </div>
              </div></td>
              <td className="exam-countdown"><span className="pill">{dDay(exam.date, today)}</span></td>
              <td><div className="schedule-date">
                <ScheduleDates dates={{ start: exam.start, end: exam.end }} />
                {(!exam.start || !exam.end) && <span>{exam.end ? "마감" : "시작"}</span>}
              </div></td>
              <td><ScheduleDates dates={exam.examDates} /></td>
              <td><ScheduleDates dates={exam.resultDates} /></td>
            </tr>;
          })}</tbody>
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
