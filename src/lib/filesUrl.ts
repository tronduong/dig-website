const BLOB_FILES_BASE_URL = 'https://7kiydjgmy8s6uukz.public.blob.vercel-storage.com';

export function filesUrl(key: string, base: string = import.meta.env.PUBLIC_FILES_BASE_URL ?? ''): string {
  const files = base.trim().replace(/\/+$/, '') || BLOB_FILES_BASE_URL;
  return `${files}/${key.replace(/^\/+/, '')}`;
}
