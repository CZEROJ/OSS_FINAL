import { dateKey, dDay } from "./planner.js";
import { describeImportance } from "./importance.js";
import { statsForWeek } from "./stats.js";
import { weekOffsetForDate, weekTaskDone, weekTasks } from "./weekTasks.js";

const visual = /그래프|차트|시각화|시각자료|타임라인|chart|graph/i;

export function chartTopic(message) {
  const text = message.replace(/\s/g, "");
  if (/글로만|텍스트로만|(?:그래프|차트|시각화|시각자료)(?:는|를)?(?:없이|빼|제외|하지마)/.test(text)) return;
  if (!visual.test(text) && !/요약|정리|현황|진행률|진척도|달성률|완료율|제출률|통계|분석|브리핑|리포트|요일별|중요도별|몇개|몇건|얼마나/.test(text)) return;
  if (/과제|LMS|제출|assignment/i.test(text) || (text.includes("마감") && !/할일|todo/i.test(text))) return "assignments";
  if (/공부|학습시간|집중시간|타이머/.test(text)) return "study";
  if (/할일|todo|중요도|우선순위|진행률|완료율|달성률/i.test(text)) return "todos";
  if (/^(오늘|이번주|주간)(일정|계획)?(요약|정리|현황|통계|브리핑|리포트|그래프|차트)/.test(text)) return "todos";
}

export function chatChart({ topic, message, dates, today, now, todos, learning }) {
  if (!topic || /내일|어제|지난달|다음달/.test(message.replace(/\s/g, ""))) return;
  const daily = message.includes("오늘");
  const { statistics, assignments } = learning;
  if (topic === "study") {
    if (/(지난|다음)\s*주|월간|이번\s*달/.test(message)) return;
    return { topic, ...statistics.studyMilliseconds };
  }
  if (topic === "todos" && /이번\s*달|월간/.test(message)) {
    const { month, weeks } = statistics.thisMonth;
    return { topic, period: "이번 달", ...month, monthly: true, counts: weeks.map(week => week.count) };
  }
  const offset = weekOffsetForDate(today, dates[0]);
  const requested = /지난\s*주/.test(message) ? -1 : /이번\s*주/.test(message) ? 0 : /다음\s*주/.test(message) ? 1 : offset;
  const period = daily ? "오늘" : "주간";
  if (topic === "assignments") {
    if (!assignments || assignments.some(item => !Number.isFinite(Date.parse(item.due)))) return;
    if ((daily ? !dates.includes(today) : requested !== offset) || /이번\s*달|월간/.test(message)) return;
    const items = assignments.map(item => ({ ...item, day: dateKey(new Date(item.due)) }))
      .filter(item => !daily || item.day === today);
    const pending = items.filter(item => !item.submitted);
    const deadlines = pending.filter(item => Date.parse(item.due) >= now.getTime()).slice(0, 3)
      .map(item => ({ title: item.title, label: dDay(item.day, today), date: item.day.slice(5).replace("-", "/") }));
    return {
      topic, period, deadlines, total: items.length, completed: items.length - pending.length,
      counts: daily ? null : dates.map(date => items.filter(item => item.day === date).length),
    };
  }
  const stats = requested === 0 ? statistics.thisWeek : requested === -1 ? statistics.lastWeek : statsForWeek(todos, requested, now);
  const chart = { topic, period: daily ? period : stats.dates[0].slice(5) + " ~ " + stats.dates[6].slice(5),
    total: stats.week.total, completed: stats.week.completed, counts: daily ? null : stats.counts };
  if (daily || /중요도|우선순위/.test(message)) {
    const tasks = daily ? weekTasks(todos, today) : [...new Set(stats.dates.flatMap(date => weekTasks(todos, date)))];
    if (daily) {
      chart.total = tasks.length;
      chart.completed = tasks.filter(task => weekTaskDone(task, today)).length;
    }
    if (/중요도|우선순위/.test(message)) {
      chart.levels = { high: 0, medium: 0, low: 0, normal: 0 };
      for (const task of tasks) chart.levels[describeImportance(task.importance).level]++;
    }
  }
  return chart;
}
