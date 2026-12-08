export function filesUrl(key: string, base: string = import.meta.env.PUBLIC_FILES_BASE_URL ?? ''): string {
  return `${base.trim().replace(/\/+$/, '')}/${key.replace(/^\/+/, '')}`;
}
