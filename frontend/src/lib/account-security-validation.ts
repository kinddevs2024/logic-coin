/** UTF-8 length without relying on TextEncoder, which older Hermes builds omit. */
export function passwordBytes(value: string): number {
  let count = 0;
  for (const character of value) {
    const point = character.codePointAt(0)!;
    count += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return count;
}

export function validNewPassword(value: string): boolean {
  return value.length >= 8 && passwordBytes(value) <= 72;
}

export function validSecurityEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function securityRetrySeconds(error: { details?: unknown; retryAfterMs?: number }): number {
  const details = error.details;
  const seconds = details && typeof details === "object" && "retryAfterSeconds" in details
    ? Number(details.retryAfterSeconds) : 0;
  const header = (error.retryAfterMs ?? 0) / 1000;
  return Math.ceil(Math.max(Number.isFinite(seconds) ? seconds : 0, Number.isFinite(header) ? header : 0, 0));
}
