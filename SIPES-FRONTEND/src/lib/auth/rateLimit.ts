interface Entry {
  count: number;
  resetAt: number;
}

const attempts = new Map<string, Entry>();

function cleanup(now: number): void {
  for (const [key, entry] of attempts) {
    if (entry.resetAt <= now) attempts.delete(key);
  }
}

export function getRetryAfterSeconds(key: string, maxAttempts: number): number {
  const now = Date.now();
  cleanup(now);
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) return 0;
  if (entry.count >= maxAttempts) return Math.ceil((entry.resetAt - now) / 1000);
  return 0;
}

export function registerFailedAttempt(key: string, windowMs: number): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}
