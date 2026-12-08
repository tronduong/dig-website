
export const VERIFY_TIMEOUT_MS = 4000;
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type BotCheckResult = 'passed' | 'refused' | 'unreachable';

export async function verifyBotToken(secret: string, token: string): Promise<BotCheckResult> {
  if (!token) return 'refused';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS);
  try {
    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }).toString(),
      signal: controller.signal,
    });
    if (!res.ok) return 'unreachable';
    const verdict = (await res.json().catch(() => null)) as { success?: unknown } | null;
    if (!verdict || typeof verdict.success !== 'boolean') return 'unreachable';
    return verdict.success ? 'passed' : 'refused';
  } catch {
    return 'unreachable';
  } finally {
    clearTimeout(timer);
  }
}
