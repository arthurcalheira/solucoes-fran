'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/admin';
import {
  createProduct, duplicateProduct, getAdminProduct, setProductPhotos, setProductStatus, setProductVideos, updateProduct,
} from '@/lib/db/admin-products-sql';
import { db } from '@/lib/db/client';
import { expireStaleOrders, markSoldOffline } from '@/lib/db/orders-sql';
import {
  isPhotoPath, isUuid, isVideoPath, MAX_PHOTOS, MAX_VIDEOS, parseProductForm, VIDEO_EXTENSIONS,
  type ProductFieldErrors, type VideoExtension,
} from '@/lib/products/form';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export type SaveState = { fieldErrors?: ProductFieldErrors; message?: string };
export type ActionResult = { ok: true } | { ok: false; message: string };
export type PhotoUpload = { path: string; token: string; thumbPath: string; thumbToken: string };
export type VideoUpload = { path: string; token: string };

const GONE = 'Esta peça não existe mais. Volte para a lista de peças.';
const FAILED = 'Não conseguimos salvar agora. Confira a internet e tente de novo.';
const BLOCKED = 'Esta peça está reservada ou já foi vendida, então não dá para mudar agora.';
const NO_PHOTO = 'Adicione pelo menos uma foto para publicar.';

/** A lista do painel e as páginas da vitrine onde a peça aparece. */
function refreshPages(slug?: string) {
  revalidatePath('/painel/pecas');
  revalidatePath('/');
  if (slug) revalidatePath(`/peca/${slug}`);
}

export async function saveProductAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();

  const rawId = formData.get('id');
  const id = typeof rawId === 'string' && rawId !== '' ? rawId : null;
  if (id !== null && !isUuid(id)) return { message: GONE };
  const publish = formData.get('intent') === 'publicar';

  const parsed = parseProductForm(formData);
  const fieldErrors: ProductFieldErrors = parsed.ok ? {} : parsed.fieldErrors;
  const photos = [...new Set(formData.getAll('photo').filter((p): p is string => typeof p === 'string' && p !== ''))];
  const videos = [...new Set(formData.getAll('video').filter((v): v is string => typeof v === 'string' && v !== ''))];

  const sql = db();
  let current: Awaited<ReturnType<typeof getAdminProduct>> = null;
  if (id) {
    try {
      current = await getAdminProduct(sql, id);
    } catch (error) {
      console.error('saveProductAction: leitura falhou', error);
      return { message: FAILED };
    }
    if (!current) return { message: GONE };
  }

  // Só entram fotos que o painel enviou (products/<uuid>/<uuid>.webp) ou que já eram desta peça.
  const own = new Set(current?.photos ?? []);
  if (photos.length > MAX_PHOTOS) fieldErrors.photos = `São no máximo ${MAX_PHOTOS} fotos.`;
  else if (photos.some((p) => !isPhotoPath(p) && !own.has(p))) {
    fieldErrors.photos = 'Não reconhecemos uma das fotos. Remova e envie de novo.';
  } else if (photos.length === 0 && publish) fieldErrors.photos = NO_PHOTO;
  else if (photos.length === 0 && (current?.status === 'available' || current?.status === 'reserved')) {
    fieldErrors.photos = 'Uma peça que está na loja precisa de pelo menos uma foto.';
  }

  const ownVideos = new Set(current?.videos ?? []);
  if (videos.length > MAX_VIDEOS) fieldErrors.videos = `São no máximo ${MAX_VIDEOS} vídeos.`;
  else if (videos.some((v) => !isVideoPath(v) && !ownVideos.has(v))) {
    fieldErrors.videos = 'Não reconhecemos um dos vídeos. Remova e envie de novo.';
  }

  const count = Object.keys(fieldErrors).length;
  if (!parsed.ok || count > 0) {
    return { fieldErrors, message: count === 1 ? 'Confira o campo destacado.' : `Confira os ${count} campos destacados.` };
  }

  // Daqui para baixo nada volta como erro de formulário depois que a peça existe:
  // um segundo envio do formulário de peça nova criaria a peça duas vezes.
  let saved: { id: string; slug: string };
  try {
    if (current) {
      if (!(await updateProduct(sql, current.id, parsed.data))) return { message: GONE };
      saved = { id: current.id, slug: current.slug };
    } else {
      saved = await createProduct(sql, parsed.data);
    }
  } catch (error) {
    console.error('saveProductAction: gravação falhou', error);
    return { message: FAILED };
  }

  const query = new URLSearchParams();
  try {
    await setProductPhotos(sql, saved.id, photos);
    await setProductVideos(sql, saved.id, videos);
    query.set('salvo', '1');
    if (publish) {
      const result = await setProductStatus(sql, saved.id, 'available');
      if (result.ok) query.set('publicada', '1');
      else query.set('aviso', result.reason);
    }
  } catch (error) {
    console.error('saveProductAction: fotos ou publicação falharam', error);
    query.set('aviso', 'erro');
  }

  refreshPages(saved.slug);
  redirect(`/painel/pecas/${saved.id}?${query}`);
}

/**
 * Autoriza o envio de fotos direto do navegador para o Storage.
 * Os caminhos são sempre gerados aqui (`products/<pasta>/<uuid>.webp` e a miniatura `_thumb`); o navegador não escolhe nome.
 * `productId` é o id da peça ou `'nova'` (peça ainda sem id: a pasta é sorteada).
 */
export async function createPhotoUploadsAction(productId: string, count: number): Promise<PhotoUpload[]> {
  await requireAdmin();
  if (productId !== 'nova' && !isUuid(productId)) throw new Error('Peça inválida.');
  if (!Number.isInteger(count) || count < 1 || count > MAX_PHOTOS) throw new Error('Quantidade de fotos inválida.');

  const folder = productId === 'nova' ? randomUUID() : productId.toLowerCase();
  const bucket = createSupabaseAdminClient().storage.from('fotos');
  const sign = async (path: string) => {
    const { data, error } = await bucket.createSignedUploadUrl(path);
    if (error || !data?.token) throw new Error('Não foi possível preparar o envio da foto.');
    return data.token;
  };

  return Promise.all(
    Array.from({ length: count }, async () => {
      const base = `products/${folder}/${randomUUID()}`;
      const path = `${base}.webp`;
      const thumbPath = `${base}_thumb.webp`;
      const [token, thumbToken] = await Promise.all([sign(path), sign(thumbPath)]);
      return { path, token, thumbPath, thumbToken };
    }),
  );
}

/** Autoriza o envio de vídeos direto do navegador para o Storage (`products/<pasta>/<uuid>.(mp4|mov|webm)`). */
export async function createVideoUploadsAction(productId: string, extensions: VideoExtension[]): Promise<VideoUpload[]> {
  await requireAdmin();
  if (productId !== 'nova' && !isUuid(productId)) throw new Error('Peça inválida.');
  if (!Array.isArray(extensions) || extensions.length < 1 || extensions.length > MAX_VIDEOS) {
    throw new Error('Quantidade de vídeos inválida.');
  }
  if (extensions.some((ext) => !(VIDEO_EXTENSIONS as readonly string[]).includes(ext))) {
    throw new Error('Formato de vídeo inválido.');
  }

  const folder = productId === 'nova' ? randomUUID() : productId.toLowerCase();
  const bucket = createSupabaseAdminClient().storage.from('fotos');

  return Promise.all(
    extensions.map(async (ext) => {
      const path = `products/${folder}/${randomUUID()}.${ext}`;
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error || !data?.token) throw new Error('Não foi possível preparar o envio do vídeo.');
      return { path, token: data.token };
    }),
  );
}

export async function setStatusAction(id: string, status: 'draft' | 'available' | 'hidden'): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id) || !['draft', 'available', 'hidden'].includes(status)) return { ok: false, message: GONE };
  try {
    const sql = db();
    const product = await getAdminProduct(sql, id);
    if (!product) return { ok: false, message: GONE };
    // Reserva vencida continua "reserved" no banco até alguém tocar na peça: acerta antes, senão ela ficaria travada.
    if (product.status === 'reserved') await expireStaleOrders(sql);
    const result = await setProductStatus(sql, id, status);
    if (!result.ok) return { ok: false, message: result.reason === 'sem_foto' ? NO_PHOTO : BLOCKED };
    refreshPages(product.slug);
    return { ok: true };
  } catch (error) {
    console.error('setStatusAction', error);
    return { ok: false, message: FAILED };
  }
}

export async function markSoldOfflineAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, message: GONE };
  try {
    const sql = db();
    const product = await getAdminProduct(sql, id);
    if (!product) return { ok: false, message: GONE };
    if (!(await markSoldOffline(sql, id))) {
      return {
        ok: false,
        message:
          product.status === 'sold'
            ? 'Esta peça já está marcada como vendida.'
            : 'Uma compradora está pagando por esta peça agora. Espere a reserva terminar e tente de novo.',
      };
    }
    refreshPages(product.slug);
    return { ok: true };
  } catch (error) {
    console.error('markSoldOfflineAction', error);
    return { ok: false, message: FAILED };
  }
}

/** Cria a cópia como rascunho e abre a cópia para edição. Só retorna quando não deu certo. */
export async function duplicateAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, message: GONE };
  let copy: { id: string } | null;
  try {
    copy = await duplicateProduct(db(), id);
  } catch (error) {
    console.error('duplicateAction', error);
    return { ok: false, message: 'Não conseguimos duplicar agora. Tente de novo.' };
  }
  if (!copy) return { ok: false, message: GONE };
  revalidatePath('/painel/pecas');
  redirect(`/painel/pecas/${copy.id}?duplicada=1`);
}
