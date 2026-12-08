export function displayListingTitle(title: string): string {
  return title
    .split('|')
    .map((segment) =>
      segment
        .trim()
        .replace(/\s*-\s*[^,]+,\s*[A-Z]{2}\s*$/i, '')
        .replace(/\s*,\s*[A-Z]{2}\s*$/i, '')
        .replace(/\s+(MSA|Metro|County)\s*$/i, '')
        .trim(),
    )
    .filter(Boolean)
    .join(' | ');
}

export function splitListingTitle(title: string): { head: string; sub: string } {
  const [head, ...rest] = displayListingTitle(title).split('|');
  return { head: head.trim(), sub: rest.join('|').trim() };
}
