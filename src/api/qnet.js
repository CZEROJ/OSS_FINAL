import {registrationEvents} from '../../shared/qnetEvents.js';

export async function fetchQnetSchedule(jmCd, signal) {
  const response =
      await fetch(`/api/qnet?jmCd=${encodeURIComponent(jmCd)}`, {signal});
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(
        '일정 조회 서버를 사용할 수 없습니다. 개발 서버를 재시작해주세요.');
  }
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || '시험 일정 조회에 실패했습니다.');
  if (!Array.isArray(data.events))
    throw new Error('시험 일정 응답 형식이 올바르지 않습니다.');
  return data;
}

export function mergeQnetEvents(previous, result) {
  // 같은 종목·조회 연도만 교체하여 새로고침 시 중복과 삭제된 공식 일정을
  // 정리합니다.
  return [
    ...registrationEvents(previous).filter(
        item =>
            !(item.source === 'qnet' && item.jmCd === result.jmCd &&
              item.sourceYear === result.year)),
    ...result.events,
  ];
}

export const eventOnDate = (event, date) =>
    event.date <= date && (event.endDate || event.date) >= date;
