import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../../../tests/helpers/factories';
import { getAdminProduct, setProductPhotos, setProductVideos } from '@/lib/db/admin-products-sql';
import { placeOrder } from '@/lib/db/orders-sql';

const h = vi.hoisted(() => ({
  sql: null as unknown,
  admin: true,
  signed: [] as string[],
  storageFails: false,
}));

class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock('@/lib/auth/admin', () => ({
  requireAdmin: vi.fn(async () => {
    if (!h.admin) throw new Redirect('/painel/login');
    return { email: 'fran@example.com' };
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
vi.mock('@/lib/db/client', async (original) => ({ ...(await original<typeof import('@/lib/db/client')>()), db: () => h.sql }));
vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    storage: {
      from: (bucket: string) => ({
        createSignedUploadUrl: async (path: string) => {
          if (h.storageFails) return { data: null, error: new Error('storage fora do ar') };
          h.signed.push(`${bucket}/${path}`);
          return { data: { token: `token-${h.signed.length}`, path, signedUrl: 'https://storage.test/x' }, error: null };
        },
      }),
    },
  }),
}));

import {
  createPhotoUploadsAction, createVideoUploadsAction, duplicateAction, markSoldOfflineAction, saveProductAction, setStatusAction,
} from './actions';

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  h.sql = t.sql;
});
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  h.admin = true;
  h.signed = [];
  h.storageFails = false;
});

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const FOLDER = '3f2b6c1e-8a4d-4f5b-9c7e-1a2b3c4d5e6f';
const PHOTO_A = `products/${FOLDER}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp`;
const PHOTO_B = `products/${FOLDER}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp`;
const VIDEO_A = `products/${FOLDER}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.mp4`;
const VIDEO_B = `products/${FOLDER}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.mov`;

function form(patch: Record<string, string | string[]> = {}): FormData {
  const values: Record<string, string | string[]> = {
    title: 'Blusa de linho', brand: 'renner', category: 'blusas', size: 'P', condition: 'nova_com_etiqueta',
    price: '59,90', originalPrice: '129,90', description: 'Nunca usada', busto: '88',
    intent: 'rascunho',
    ...patch,
  };
  const fd = new FormData();
  for (const [name, value] of Object.entries(values)) {
    for (const v of Array.isArray(value) ? value : [value]) fd.append(name, v);
  }
  return fd;
}

/** Roda a ação e devolve para onde ela redirecionou (ou o estado que ela devolveu). */
async function save(fd: FormData) {
  try {
    return { state: await saveProductAction({}, fd), url: null };
  } catch (e) {
    if (e instanceof Redirect) return { state: null, url: new URL(e.url, 'http://x') };
    throw e;
  }
}

const count = async () => (await t.sql`select count(*)::int as n from products`)[0].n as number;

describe('saveProductAction', () => {
  it('sem sessão de admin não grava nada', async () => {
    h.admin = false;
    await expect(saveProductAction({}, form())).rejects.toThrow('redirect:/painel/login');
    expect(await count()).toBe(0);
  });

  it('cria rascunho com as fotos na ordem e vai para a edição', async () => {
    const { url } = await save(form({ photo: [PHOTO_B, PHOTO_A] }));
    expect(url!.pathname).toMatch(new RegExp(`^/painel/pecas/${UUID}$`));
    expect(url!.searchParams.get('salvo')).toBe('1');
    const saved = await getAdminProduct(t.sql, url!.pathname.split('/').pop()!);
    expect(saved).toMatchObject({
      status: 'draft', title: 'Blusa de linho', priceCents: 5990, originalPriceCents: 12990,
      measurements: { busto: 88 }, photos: [PHOTO_B, PHOTO_A],
    });
  });

  it('erro de campo não cria peça', async () => {
    const { state } = await save(form({ title: 'ab', price: '' }));
    expect(Object.keys(state!.fieldErrors!).sort()).toEqual(['price', 'title']);
    expect(await count()).toBe(0);
  });

  it('publicar sem foto avisa antes de criar; com foto publica', async () => {
    const without = await save(form({ intent: 'publicar' }));
    expect(without.state!.fieldErrors).toEqual({ photos: 'Adicione pelo menos uma foto para publicar.' });
    expect(await count()).toBe(0);

    const { url } = await save(form({ intent: 'publicar', photo: PHOTO_A }));
    expect(url!.searchParams.get('publicada')).toBe('1');
    expect(await getAdminProduct(t.sql, url!.pathname.split('/').pop()!)).toMatchObject({ status: 'available' });
  });

  it('recusa caminho de foto que o painel não gerou', async () => {
    for (const photo of ['https://evil.example/x.webp', `products/${FOLDER}/../../x.webp`, 'seed/1.webp']) {
      const { state } = await save(form({ photo }));
      expect(state!.fieldErrors).toHaveProperty('photos');
    }
    expect(await count()).toBe(0);
  });

  it('edita mantendo slug, situação e fotos antigas que já eram da peça', async () => {
    const p = await insertProduct(t.sql);
    await setProductPhotos(t.sql, p.id, ['seed/1.webp']);
    const { url } = await save(form({ id: p.id, title: 'Vestido midi tucanos', photo: [PHOTO_A, 'seed/1.webp'] }));
    expect(url!.pathname).toBe(`/painel/pecas/${p.id}`);
    expect(await getAdminProduct(t.sql, p.id)).toMatchObject({
      slug: p.slug, status: 'available', title: 'Vestido midi tucanos', photos: [PHOTO_A, 'seed/1.webp'],
    });
  });

  it('peça que está na loja não fica sem foto', async () => {
    const p = await insertProduct(t.sql);
    await setProductPhotos(t.sql, p.id, ['seed/1.webp']);
    const { state } = await save(form({ id: p.id }));
    expect(state!.fieldErrors).toHaveProperty('photos');
    expect((await getAdminProduct(t.sql, p.id))!.photos).toEqual(['seed/1.webp']);
  });

  it('id inválido ou de peça que não existe não cria nem altera nada', async () => {
    expect((await save(form({ id: "x' or 1=1 --" }))).state!.message).toBeTruthy();
    expect((await save(form({ id: FOLDER }))).state!.message).toBeTruthy();
    expect(await count()).toBe(0);
  });
});

describe('createPhotoUploadsAction', () => {
  it('só assina caminhos gerados no servidor, dentro de products/<uuid>/', async () => {
    const uploads = await createPhotoUploadsAction(FOLDER, 2);
    expect(uploads).toHaveLength(2);
    for (const u of uploads) {
      expect(u.path).toMatch(new RegExp(`^products/${FOLDER}/${UUID}\\.webp$`));
      expect(u.thumbPath).toBe(u.path.replace(/\.webp$/, '_thumb.webp'));
      expect(u.token).toBeTruthy();
      expect(u.thumbToken).toBeTruthy();
    }
    expect(h.signed).toHaveLength(4);
    expect(h.signed.every((s) => new RegExp(`^fotos/products/${FOLDER}/${UUID}(_thumb)?\\.webp$`).test(s))).toBe(true);
  });

  it("peça nova ('nova') ganha uma pasta sorteada", async () => {
    const [u] = await createPhotoUploadsAction('nova', 1);
    expect(u.path).toMatch(new RegExp(`^products/${UUID}/${UUID}\\.webp$`));
  });

  it('recusa pasta fora do padrão, quantidade inválida e quem não é admin', async () => {
    for (const folder of ['../x', `${FOLDER}/..`, '', 'products']) {
      await expect(createPhotoUploadsAction(folder, 1)).rejects.toThrow();
    }
    for (const n of [0, 7, 1.5, Number.NaN]) await expect(createPhotoUploadsAction(FOLDER, n)).rejects.toThrow();
    h.admin = false;
    await expect(createPhotoUploadsAction(FOLDER, 1)).rejects.toThrow('redirect:/painel/login');
    expect(h.signed).toEqual([]);
  });

  it('falha do Storage vira erro, não caminho sem token', async () => {
    h.storageFails = true;
    await expect(createPhotoUploadsAction(FOLDER, 1)).rejects.toThrow();
  });
});

describe('ações da peça', () => {
  it('oculta e publica de novo; publicar sem foto explica o motivo', async () => {
    const p = await insertProduct(t.sql);
    expect(await setStatusAction(p.id, 'hidden')).toEqual({ ok: true });
    expect(await setStatusAction(p.id, 'available')).toEqual({ ok: false, message: 'Adicione pelo menos uma foto para publicar.' });
    await setProductPhotos(t.sql, p.id, ['seed/1.webp']);
    expect(await setStatusAction(p.id, 'available')).toEqual({ ok: true });
  });

  it('peça com reserva valendo não muda; com reserva vencida volta a poder ser ocultada', async () => {
    const p = await insertProduct(t.sql);
    await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
    expect(await setStatusAction(p.id, 'hidden')).toMatchObject({ ok: false });
    expect(await markSoldOfflineAction(p.id)).toMatchObject({ ok: false });

    await t.sql`update products set reserved_until = now() - interval '1 minute' where id = ${p.id}`;
    await t.sql`update orders set expires_at = now() - interval '1 minute'`;
    expect(await setStatusAction(p.id, 'hidden')).toEqual({ ok: true });
    expect((await getAdminProduct(t.sql, p.id))!.status).toBe('hidden');
  });

  it('marca como vendida fora do site uma vez só', async () => {
    const p = await insertProduct(t.sql);
    expect(await markSoldOfflineAction(p.id)).toEqual({ ok: true });
    expect((await getAdminProduct(t.sql, p.id))!.status).toBe('sold');
    expect(await markSoldOfflineAction(p.id)).toEqual({ ok: false, message: 'Esta peça já está marcada como vendida.' });
  });

  it('duplica e abre a cópia com fotos e vídeos', async () => {
    const p = await insertProduct(t.sql);
    await setProductPhotos(t.sql, p.id, ['seed/1.webp']);
    await setProductVideos(t.sql, p.id, [VIDEO_A]);
    const error = await duplicateAction(p.id).catch((e) => e);
    expect(error).toBeInstanceOf(Redirect);
    const url = new URL((error as Redirect).url, 'http://x');
    expect(url.searchParams.get('duplicada')).toBe('1');
    expect(await getAdminProduct(t.sql, url.pathname.split('/').pop()!)).toMatchObject({
      status: 'draft', photos: ['seed/1.webp'], videos: [VIDEO_A],
    });
  });

  it('salva vídeos válidos na ordem e recusa caminhos estranhos ou mais que 2', async () => {
    const { url } = await save(form({ photo: PHOTO_A, video: [VIDEO_B, VIDEO_A] }));
    const saved = await getAdminProduct(t.sql, url!.pathname.split('/').pop()!);
    expect(saved?.videos).toEqual([VIDEO_B, VIDEO_A]);

    const bad = await save(form({ photo: PHOTO_A, video: 'https://evil.example/v.mp4' }));
    expect(bad.state!.fieldErrors).toHaveProperty('videos');

    const extra = await save(form({
      photo: PHOTO_A,
      video: [VIDEO_A, VIDEO_B, `products/${FOLDER}/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.webm`],
    }));
    expect(extra.state!.fieldErrors).toHaveProperty('videos');
  });

  it('createVideoUploadsAction assina apenas extensões válidas e exige admin', async () => {
    const slots = await createVideoUploadsAction(FOLDER, ['mp4', 'mov']);
    expect(slots).toHaveLength(2);
    expect(slots[0].path).toMatch(new RegExp(`^products/${FOLDER}/${UUID}\\.mp4$`));
    expect(slots[1].path).toMatch(new RegExp(`^products/${FOLDER}/${UUID}\\.mov$`));
    await expect(createVideoUploadsAction(FOLDER, ['avi' as never])).rejects.toThrow();
    await expect(createVideoUploadsAction(FOLDER, [])).rejects.toThrow();
    h.admin = false;
    await expect(createVideoUploadsAction(FOLDER, ['mp4'])).rejects.toThrow('redirect:/painel/login');
  });

  it('nenhuma ação roda sem admin nem com id que não é uuid', async () => {
    const p = await insertProduct(t.sql);
    expect(await setStatusAction('1; drop table products', 'hidden')).toMatchObject({ ok: false });
    expect(await setStatusAction(p.id, 'sold' as never)).toMatchObject({ ok: false });
    expect(await markSoldOfflineAction('nope')).toMatchObject({ ok: false });
    expect(await duplicateAction('nope')).toMatchObject({ ok: false });
    h.admin = false;
    await expect(setStatusAction(p.id, 'hidden')).rejects.toThrow('redirect:/painel/login');
    await expect(markSoldOfflineAction(p.id)).rejects.toThrow('redirect:/painel/login');
    await expect(duplicateAction(p.id)).rejects.toThrow('redirect:/painel/login');
    expect((await getAdminProduct(t.sql, p.id))!.status).toBe('available');
    expect(await count()).toBe(1);
  });
});
