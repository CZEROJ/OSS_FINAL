import {XMLParser, XMLValidator} from 'fast-xml-parser';
import { registrationEvents } from '../shared/qnetEvents.js';

export const qualifications = {
  '1320': '정보처리기사',
  '2290': '정보처리산업기사',
  '1150': '전기기사',
};

export class QnetError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

function dateValue(value) {
  const digits = String(value ?? '').trim().replace(/[-.]/g, '');
  if (!/^\d{8}$/.test(digits)) return null;
  const date = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) &&
          parsed.toISOString().slice(0, 10) === date ?
      date :
      null;
}

const phases = [
  ['written-registration', '필기 원서접수', 'docregstartdt', 'docregenddt',
   'docexamstartdt', 'docexamenddt', 'docpassdt'],
  ['practical-registration', '실기 원서접수', 'pracregstartdt', 'pracregenddt',
   'pracexamstartdt', 'pracexamenddt', 'pracpassstartdt', 'pracpassenddt'],
];

function scheduleDates(startValue, endValue) {
  const start = dateValue(startValue);
  const end = dateValue(endValue);
  if ((!start && !end) || (start && end && end < start)) return undefined;
  return { start, end };
}

export function parseSchedule(xml, jmCd, sourceYear) {
  if (XMLValidator.validate(xml) !== true)
    throw new QnetError('Q-Net에서 올바른 XML 응답을 받지 못했습니다.');
  const parsed =
      new XMLParser({parseTagValue: false, trimValues: true}).parse(xml);
  const header = parsed.response?.header;
  if (!header || !['00', '0'].includes(String(header.resultCode))) {
    const code = String(
        header?.resultCode ??
        parsed.OpenAPI_ServiceResponse?.cmmMsgHeader?.returnReasonCode ?? '');
    throw new QnetError(`Q-Net 조회가 거절되었습니다${
        code ? ` (코드 ${code.replace(/[^\w-]/g, '')})` :
               ''}. 인증키와 서비스 활용 승인을 확인해주세요.`);
  }
  const raw = parsed.response?.body?.items?.item;
  const rows = raw ? (Array.isArray(raw) ? raw : [raw]) : [];
  const events = new Map();
  for (const original of rows) {
    const item = Object.fromEntries(Object.entries(original).map(
        ([key, value]) => [key.toLowerCase(), value]));
    const round = String(item.implplannm ?? item.description ?? '정기시험');
    const name = String(item.jmfldnm ?? item.jmfldmm ?? qualifications[jmCd]);
    for (const [phase, label, startField, endField, examStart, examEnd,
      resultStart, resultEnd] of phases) {
      const start = dateValue(item[startField]);
      if (!start) continue;
      const end = dateValue(item[endField]) ?? start;
      if (end < start) continue;
      const id = `qnet-${jmCd}-${sourceYear}-${encodeURIComponent(round)}-${
          phase}-${start}`;
      events.set(id, {
        id,
        title: `${name} · ${round} · ${label}`,
        date: start,
        endDate: end,
        category: '시험',
        source: 'qnet',
        jmCd,
        sourceYear,
        phase,
        examDates: scheduleDates(item[examStart], item[examEnd]),
        resultDates: scheduleDates(item[resultStart], item[resultEnd]),
        detail: `Q-Net 공식 일정 · ${start}${
            end !== start ?
                ` ~ ${end}` :
                ''}. 시험 기간은 종목·회차별 공통 안내이며 개인별 시험일은 수험표를 확인하세요.`,
      });
    }
  }
  return registrationEvents([...events.values()]).sort(
      (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export async function getQnetSchedule(
    {jmCd, serviceKey, fetchImpl = fetch, now = new Date()}) {
  if (!Object.hasOwn(qualifications, jmCd))
    throw new QnetError('지원하지 않는 종목 코드입니다.', 400);
  if (!serviceKey?.trim())
    throw new QnetError(
        'Q-Net 인증키가 설정되지 않았습니다. 서버의 QNET_SERVICE_KEY를 설정해주세요.',
        503);
  let key = serviceKey.trim();
  try {
    key = decodeURIComponent(key);
  } catch { /* 이미 디코딩된 키도 허용 */
  }
  const url = new URL(
      'http://openapi.q-net.or.kr/api/service/rest/InquiryTestInformationNTQSVC/getJMList');
  url.searchParams.set('serviceKey', key);
  url.searchParams.set('jmCd', jmCd);
  let response;
  try {
    response = await fetchImpl(
        url, {signal: AbortSignal.timeout(15000), redirect: 'error'});
  } catch {
    throw new QnetError(
        'Q-Net 서버에 연결하지 못했습니다. 잠시 후 다시 조회해주세요.');
  }
  if (!response.ok)
    throw new QnetError(
        `Q-Net 서버가 조회에 실패했습니다 (HTTP ${response.status}).`);
  const xml = await response.text();
  const year = Number(
      new Intl.DateTimeFormat('en', {year: 'numeric', timeZone: 'Asia/Seoul'})
          .format(now));
  return {
    jmCd,
    name: qualifications[jmCd],
    year,
    events: parseSchedule(xml, jmCd, year),
    fetchedAt: now.toISOString()
  };
}
