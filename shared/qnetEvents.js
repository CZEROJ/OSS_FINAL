// 이전에 저장한 기간 일정도 접수 시작·마감일로 변환합니다.
export function registrationEvents(events) {
  return events.flatMap(event => {
    if (event.source !== "qnet") return [event];
    if (/^(written|practical)-registration-(start|end)$/.test(event.phase)) return [event];
    if (!["written-registration", "practical-registration"].includes(event.phase)) return [];
    const end = event.endDate || event.date;
    const detail = `Q-Net 원서접수 기간: ${event.date} ~ ${end}`;
    return [
      { ...event, id: `${event.id}-start`, phase: `${event.phase}-start`, title: `${event.title} 시작`, date: event.date, endDate: event.date, detail },
      { ...event, id: `${event.id}-end`, phase: `${event.phase}-end`, title: `${event.title} 마감`, date: end, endDate: end, detail },
    ];
  });
}
