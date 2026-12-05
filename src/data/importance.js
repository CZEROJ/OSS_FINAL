export function normalizeImportance(value) {
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : null;
}

export function describeImportance(value) {
  const score = normalizeImportance(value);
  if (score === null) return { level: "normal", text: "일반" };
  if (score <= 33) return { level: "low", text: "낮음 (" + score + ")" };
  if (score <= 66) return { level: "medium", text: "보통 (" + score + ")" };
  return { level: "high", text: "높음 (" + score + ")" };
}
