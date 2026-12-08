const PRIVATE_PAGES = ['/legal', '/om', '/add-property'];

export function sitemapFilter(page) {
  const pathname = new URL(page).pathname.replace(/\/$/, '');
  if (pathname.startsWith('/api/')) return false;
  if (PRIVATE_PAGES.includes(pathname)) return false;
  if (pathname.startsWith('/om/')) return false;
  if (pathname.includes('/alternate-home')) return false;
  if (pathname.endsWith('/detail')) return false;
  if (pathname.endsWith('/om')) return false;
  return true;
}
