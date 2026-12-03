import { useEffect, useState } from "react";
import { fetchQnetSchedule, mergeQnetEvents } from "../api/qnet";

export function useQnetSync(setEvents) {
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function sync() {
      const results = await Promise.allSettled(["1320", "2290", "1150"].map(code => fetchQnetSchedule(code, controller.signal)));
      if (controller.signal.aborted) return;
      const available = results.filter(r => r.status === "fulfilled");
      if (available.length) setEvents(previous => available.reduce((events, r) => mergeQnetEvents(events, r.value), previous));
      setStatus(available.length === results.length ? "success" : "error");
    }
    sync();
    return () => controller.abort();
  }, [setEvents, attempt]);
  function retry() {
    setStatus("loading");
    setAttempt(previous => previous + 1);
  }
  return { status, retry };
}
