import { afterEach, describe, expect, it, vi } from 'vitest';
import { mediaUrl, photoUrl } from './photos';

afterEach(() => vi.unstubAllEnvs());

describe('photoUrl / mediaUrl', () => {
  it('monta URL completa e da miniatura', () => {
    vi.stubEnv('NEXT_PUBLIC_PHOTOS_BASE_URL', 'https://x.supabase.co/storage/v1/object/public/fotos/');
    expect(photoUrl('products/1/a.webp')).toBe('https://x.supabase.co/storage/v1/object/public/fotos/products/1/a.webp');
    expect(photoUrl('products/1/a.webp', 'thumb')).toBe('https://x.supabase.co/storage/v1/object/public/fotos/products/1/a_thumb.webp');
    expect(mediaUrl('products/1/v.mp4')).toBe('https://x.supabase.co/storage/v1/object/public/fotos/products/1/v.mp4');
  });

  it('funciona com base local sem barra final', () => {
    vi.stubEnv('NEXT_PUBLIC_PHOTOS_BASE_URL', '/dev-fotos');
    expect(photoUrl('seed/3.webp', 'thumb')).toBe('/dev-fotos/seed/3_thumb.webp');
  });
});
