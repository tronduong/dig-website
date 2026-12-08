import { isIndexableHost } from './hosts';

export interface GaScriptTag {
  async: boolean;
  src: string;
}

export interface GaWindow {
  location: { hostname: string };
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

export interface GaDocument<T extends GaScriptTag = GaScriptTag> {
  createElement(tag: 'script'): T;
  head: { appendChild(node: T): unknown };
}

export function loadGaOnIndexableHost<T extends GaScriptTag>(
  win: GaWindow,
  doc: GaDocument<T>,
  measurementId: string | undefined,
): boolean {
  const gaId = (measurementId ?? '').trim();
  if (!gaId) return false;
  if (!isIndexableHost(win.location.hostname)) return false;

  const dataLayer: unknown[] = (win.dataLayer = win.dataLayer || []);
  win.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
  win.gtag('js', new Date());
  win.gtag('config', gaId, { anonymize_ip: true });

  const script = doc.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  doc.head.appendChild(script);
  return true;
}
