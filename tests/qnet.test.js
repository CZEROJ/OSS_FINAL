import test from "node:test";
import assert from "node:assert/strict";
import { getQnetSchedule, parseSchedule } from "../server/qnet.js";
import { createQnetHandler } from "../api/qnet.js";
import { mergeQnetEvents, eventOnDate } from "../src/api/qnet.js";
import { registrationEvents } from "../shared/qnetEvents.js";

const xml = `<response><header><resultCode>00</resultCode></header><body><items><item>
  <jmfldnm>정보처리기사</jmfldnm><implplannm>2026년 정기 기사 1회</implplannm>
  <docregstartdt>20260112</docregstartdt><docregenddt>20260115</docregenddt>
  <docexamstartdt>20260130</docexamstartdt><docexamenddt>20260303</docexamenddt>
  <pracpassstartdt>20261218</pracpassstartdt><pracpassenddt>20270217</pracpassenddt>
</item></items></body></response>`;

test("긴 시험·발표 기간은 제외하고 접수 시작일과 마감일에만 표시한다", () => {
  const events = parseSchedule(xml, "1320", 2026);
  assert.equal(events.length, 2);
  assert.equal(events[0].date, "2026-01-12");
  assert.equal(events[1].date, "2026-01-15");
  assert.ok(events[0].title.endsWith("시작"));
  assert.ok(events[1].title.endsWith("마감"));
  assert.ok(events.every(event => event.date === event.endDate));
  assert.equal(events.some(event => eventOnDate(event, "2026-01-13")), false);
  assert.equal(events.some(event => eventOnDate(event, "2027-01-01")), false);
});

test("같은 종목 재연동은 중복 없이 갱신하고 개인·다른 종목 일정을 유지한다", () => {
  const result = { jmCd: "1320", year: 2026, events: parseSchedule(xml, "1320", 2026) };
  const manual = { id: "personal", date: "2026-02-01" };
  const other = { id: "other", source: "qnet", jmCd: "1150", sourceYear: 2026, phase: "written-registration-start" };
  const stale = { id: "removed", source: "qnet", jmCd: "1320", sourceYear: 2026 };
  const once = mergeQnetEvents([manual, other, stale], result);
  assert.deepEqual(mergeQnetEvents(once, result), once);
  assert.equal(once.length, 4);
  assert.equal(once.includes(manual), true);
  assert.equal(once.includes(other), true);
  assert.equal(once.includes(stale), false);
});

test("일정 없음, 인증 오류, 잘못된 날짜를 구분한다", () => {
  assert.deepEqual(parseSchedule('<response><header><resultCode>00</resultCode></header><body><items/></body></response>', "1320", 2026), []);
  assert.throws(() => parseSchedule('<response><header><resultCode>30</resultCode></header></response>', "1320", 2026), /코드 30/);
  assert.throws(() => parseSchedule('<html>login</html>', "1320", 2026), /거절/);
  assert.equal(parseSchedule(xml.replace('20260112', '20260230'), "1320", 2026).length, 0);
  assert.equal(parseSchedule(xml.replace('20260115', '20260111'), "1320", 2026).length, 0);
});

test("키를 이중 인코딩하지 않으며 응답에는 키를 포함하지 않는다", async () => {
  const result = await getQnetSchedule({ jmCd: "1320", serviceKey: "example%2Bkey%3D", now: new Date("2026-12-03T00:00:00Z"), fetchImpl: async url => {
    assert.equal(url.searchParams.get("serviceKey"), "example+key=");
    assert.equal(url.searchParams.get("jmCd"), "1320");
    return new Response(xml);
  } });
  assert.equal(JSON.stringify(result).includes("example"), false);
  assert.deepEqual(result.events.map(event => event.date), ["2026-01-12", "2026-01-15"]);
  assert.ok(eventOnDate(result.events[0], "2026-01-12"));
  assert.ok(eventOnDate(result.events[1], "2026-01-15"));
});

test("저장된 예전 기간 일정도 재조회 없이 시작·마감 알림으로 변환한다", () => {
  const old = [
    { id: "old-result", source: "qnet", phase: "practical-result", date: "2026-12-18", endDate: "2027-02-17" },
    { id: "old-registration", source: "qnet", phase: "written-registration", date: "2026-01-12", endDate: "2026-01-15", title: "필기 원서접수" },
    { id: "personal", date: "2027-01-01" },
  ];
  const result = registrationEvents(old);
  assert.deepEqual(result.map(event => event.id), ["old-registration-start", "old-registration-end", "personal"]);
  assert.deepEqual(registrationEvents(result), result);
});

test("잘못된 종목·키 누락·네트워크 오류를 처리한다", async () => {
  await assert.rejects(getQnetSchedule({ jmCd: "../invalid", serviceKey: "key" }), /종목/);
  await assert.rejects(getQnetSchedule({ jmCd: "1320", serviceKey: "" }), /설정/);
  await assert.rejects(getQnetSchedule({ jmCd: "1320", serviceKey: "key", fetchImpl: async () => { throw new Error("private URL"); } }), /연결하지 못/);
});

test("HTTP API는 키 누락에 503, POST에 405를 반환한다", async () => {
  for (const [method, status] of [["GET", 503], ["POST", 405]]) {
    const res = { setHeader() {}, end(body) { this.body = JSON.parse(body); } };
    await createQnetHandler("")({ method, url: "/api/qnet?jmCd=1320" }, res);
    assert.equal(res.statusCode, status);
    assert.ok(res.body.error);
  }
});
