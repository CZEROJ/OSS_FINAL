const day = 86400000;

export function weekWindow(monday) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(monday)) return null;
  const first = new Date(monday + "T00:00:00Z");
  if (!Number.isFinite(+first) || first.getUTCDay() !== 1 || !first.toISOString().startsWith(monday)) return null;
  const start = +first - 9 * 3600000;
  return { start, end: start + 7 * day };
}

export async function readAssignments(base, token, range) {
  const origin = new URL(base).origin;
  let url = new URL("/api/v1/planner/items", origin);
  url.search = new URLSearchParams({ start_date: new Date(range.start).toISOString(), end_date: new Date(range.end).toISOString(), per_page:"100" });
  const seen = new Set(), items = new Map();
  while (url && !seen.has(url.href)) {
    seen.add(url.href);
    const response = await fetch(url, { headers:{ Authorization:"Bearer " + token }, redirect:"error", signal:AbortSignal.timeout(15000) });
    if (!response.ok) throw Error("LMS 과제를 불러오지 못했어요 (" + response.status + ").");
    for (const row of await response.json()) {
      if (row.plannable_type !== "assignment") continue;
      const due = row.plannable?.due_at || row.plannable_date;
      const time = Date.parse(due);
      if (!(time >= range.start && time < range.end)) continue;
      const id = String(row.course_id) + ":" + row.plannable_id;
      const link = new URL(row.html_url || "/courses/" + row.course_id + "/assignments/" + row.plannable_id, origin);
      items.set(id, { id, title:row.plannable.title, course:row.context_name, due, url:link.origin === origin ? link.href : null,
        submitted:Boolean(row.submissions?.submitted || row.submissions?.graded || row.submissions?.excused) });
    }
    const next = response.headers.get("link")?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
    url = next ? new URL(next, origin) : null;
    if (url && url.origin !== origin) throw Error("LMS 페이지 주소를 확인할 수 없어요.");
  }
  return [...items.values()].sort((a,b) => Date.parse(a.due)-Date.parse(b.due));
}

export function assignmentsHandler(env) {
  return async (req, res) => {
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Cache-Control","no-store");
    const range = weekWindow(new URL(req.url,"http://localhost").searchParams.get("week"));
    try {
      if (req.method !== "GET" || !range) { res.statusCode = 400; throw Error("월요일 날짜를 지정해 주세요."); }
      if (!env.LMS_BASE_URL || !env.LMS_API_KEY) { res.statusCode = 503; throw Error("LMS 연결 설정이 필요해요."); }
      res.end(JSON.stringify(await readAssignments(env.LMS_BASE_URL, env.LMS_API_KEY, range)));
    } catch (error) {
      if (res.statusCode === 200) res.statusCode = 502;
      res.end(JSON.stringify({ error:error.message }));
    }
  };
}
