export function localDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dailyChallengeGameCount(dayKey = new Date().toISOString().slice(0, 10)) {
  return dayKey < "2026-12-07" ? 6 : 7;
}

export function withDailyChallengeGameCount(text: string, dayKey?: string) {
  return text.replace("{gameCount}", String(dailyChallengeGameCount(dayKey)));
}
