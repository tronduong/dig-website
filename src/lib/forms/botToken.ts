
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const GIVE_UP_MS = 30_000;

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(widgetId: string): void;
}

function turnstileApi(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile;
}

let scriptLoaded: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (turnstileApi()) return Promise.resolve();
  if (!scriptLoaded) {
    scriptLoaded = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptLoaded = null;
        reject(new Error('bot check script did not load'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptLoaded;
}

export async function getBotToken(siteKey: string = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY ?? ''): Promise<string> {
  if (!siteKey) return '';
  await loadScript();
  const api = turnstileApi();
  if (!api) throw new Error('bot check unavailable');

  return new Promise<string>((resolve, reject) => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647';
    document.body.appendChild(host);

    let widgetId = '';
    let settled = false;
    const finish = (settle: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        if (widgetId) api.remove(widgetId);
      } catch {
      }
      host.remove();
      settle();
    };
    const timer = setTimeout(() => finish(() => reject(new Error('bot check timed out'))), GIVE_UP_MS);

    widgetId = api.render(host, {
      sitekey: siteKey,
      appearance: 'interaction-only',
      callback: (token: string) => finish(() => resolve(token)),
      'error-callback': () => finish(() => reject(new Error('bot check failed'))),
      'timeout-callback': () => finish(() => reject(new Error('bot check expired'))),
    });
  });
}
