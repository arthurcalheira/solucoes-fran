export function mediaUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? '').replace(/\/$/, '');
  return `${base}/${path}`;
}

export function photoUrl(path: string, variant: 'full' | 'thumb' = 'full'): string {
  const file = variant === 'thumb' ? path.replace(/\.webp$/, '_thumb.webp') : path;
  return mediaUrl(file);
}
