import process from "node:process";
import { getQnetSchedule, QnetError } from "../server/qnet.js";

// Vercel Function와 Vite 개발 서버가 동일한 처리 함수를 사용합니다.
export function createQnetHandler(serviceKey) {
  return async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      res.statusCode = 405;
      res.end(JSON.stringify({ error: "GET 요청만 지원합니다." }));
      return;
    }
    try {
      const url = new URL(req.url, "http://localhost");
      const result = await getQnetSchedule({ jmCd: url.searchParams.get("jmCd") ?? "1320", serviceKey });
      res.end(JSON.stringify(result));
    } catch (error) {
      res.statusCode = error instanceof QnetError ? error.status : 500;
      res.end(JSON.stringify({ error: error instanceof QnetError ? error.message : "시험 일정 조회 중 오류가 발생했습니다." }));
    }
  };
}

export default async function handler(req, res) {
  return createQnetHandler(process.env.QNET_SERVICE_KEY)(req, res);
}
