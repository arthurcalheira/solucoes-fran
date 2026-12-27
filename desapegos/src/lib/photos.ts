export function photoUrl(path: string, variant: 'full' | 'thumb' = 'full'): string {
  const base = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? '').replace(/\/$/, '');
  const file = variant === 'thumb' ? path.replace(/\.webp$/, '_thumb.webp') : path;
  return `${base}/${file}`;
}
