'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPhotoUploadsAction, type PhotoUpload } from '@/app/painel/(protegido)/pecas/actions';
import { photoUrl } from '@/lib/photos';
import { isPhotoPath, MAX_PHOTOS } from '@/lib/products/form';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

/** Por onde as fotos saem do navegador. O padrão fala com o Storage; a troca existe para testes e pré-visualização. */
export type PhotoTransport = {
  /** Pede ao servidor `count` caminhos já autorizados para envio. */
  request: (folder: string, count: number) => Promise<PhotoUpload[]>;
  /** Envia a foto e a miniatura para os caminhos autorizados. */
  send: (slot: PhotoUpload, full: Blob, thumb: Blob, contentType: string) => Promise<void>;
};

const storageTransport: PhotoTransport = {
  request: (folder, count) => createPhotoUploadsAction(folder, count),
  async send(slot, full, thumb, contentType) {
    const bucket = createSupabaseBrowserClient().storage.from('fotos');
    const files: [string, string, Blob][] = [
      [slot.path, slot.token, full],
      [slot.thumbPath, slot.thumbToken, thumb],
    ];
    for (const [path, token, body] of files) {
      // Cada foto tem nome único: o navegador da compradora pode guardar por um ano.
      const { error } = await bucket.uploadToSignedUrl(path, token, body, { contentType, cacheControl: '31536000' });
      if (error) throw error;
    }
  },
};

export type PhotoPickerStatus = { ready: number; pending: number; failed: number };

type Item = {
  key: string;
  /** Caminho no Storage, quando o envio terminou. */
  path: string | null;
  /** Miniatura para mostrar: do Storage (foto já salva) ou local (foto recém-preparada). */
  preview: string | null;
  status: 'waiting' | 'preparing' | 'sending' | 'done' | 'error';
  progress: number;
  error?: string;
};

type Drag = {
  key: string;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  grabX: number;
  grabY: number;
  touch: boolean;
  active: boolean;
  timer: number;
};

class UnreadablePhoto extends Error {}

const UNREADABLE = 'Não conseguimos abrir esta foto. Tente outra, em JPG ou PNG.';
const SEND_FAILED = 'A foto não foi enviada. Confira a internet e tente de novo.';

/** Nenhuma etapa fica esperando para sempre: passou do tempo, vira erro com "tentar de novo". */
function within<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('tempo esgotado')), ms);
    work.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

async function isWebp(blob: Blob): Promise<boolean> {
  const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const ascii = (from: number) => String.fromCharCode(...head.slice(from, from + 4));
  return head.length === 12 && ascii(0) === 'RIFF' && ascii(8) === 'WEBP';
}

/**
 * Reduz a foto no navegador: lado maior 1600 px e miniatura de 600 px, em WebP.
 * Navegador que não grava WebP devolve outro formato sem avisar; aí as duas saem em JPEG
 * (o nome continua `.webp`, e quem abre a foto segue o tipo informado no envio).
 */
async function prepare(file: File, onProgress: (percent: number) => void) {
  try {
    const { default: compress } = await import('browser-image-compression');
    const make = async (fileType: string) => {
      // Sem web worker: a biblioteca buscaria o próprio código num CDN de terceiros.
      const full = await compress(file, {
        maxWidthOrHeight: 1600, fileType, initialQuality: 0.8, useWebWorker: false,
        onProgress: (p) => onProgress(p * 0.7),
      });
      const thumb = await compress(file, {
        maxWidthOrHeight: 600, fileType, initialQuality: 0.75, useWebWorker: false,
        onProgress: (p) => onProgress(70 + p * 0.3),
      });
      return { full: full as Blob, thumb: thumb as Blob, contentType: fileType };
    };
    const webp = await within(make('image/webp'), 60_000);
    if ((await isWebp(webp.full)) && (await isWebp(webp.thumb))) return webp;
    return await within(make('image/jpeg'), 60_000);
  } catch {
    throw new UnreadablePhoto();
  }
}

const ICON = {
  'aria-hidden': true,
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const STEP_LABEL: Record<'waiting' | 'preparing' | 'sending', string> = {
  waiting: 'Na fila',
  preparing: 'Preparando',
  sending: 'Enviando',
};

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let nextKey = 0;

type Props = {
  /** Pasta das fotos no Storage: o id da peça, ou `'nova'` enquanto ela não existe. */
  folder: string;
  /** Fotos já salvas, na ordem (a primeira é a capa). */
  initial: string[];
  error?: string;
  errorId: string;
  inputId: string;
  onStatus?: (status: PhotoPickerStatus) => void;
  onChange?: () => void;
  transport?: PhotoTransport;
};

export function PhotoPicker({ folder, initial, error, errorId, inputId, onStatus, onChange, transport = storageTransport }: Props) {
  const [items, setItems] = useState<Item[]>(() =>
    initial.map((path) => ({ key: `salva-${path}`, path, preview: photoUrl(path, 'thumb'), status: 'done', progress: 100 })),
  );
  const [note, setNote] = useState('');
  const [said, setSaid] = useState('');
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const files = useRef(new Map<string, File>());
  const removed = useRef(new Set<string>());
  const queue = useRef<string[]>([]);
  const working = useRef(false);
  const slots = useRef<PhotoUpload[]>([]);
  const localUrls = useRef(new Map<string, string>());
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const slotEls = useRef(new Map<string, HTMLLIElement>());
  const tileEls = useRef(new Map<string, HTMLDivElement>());
  const before = useRef<Map<string, DOMRect> | null>(null);
  const drag = useRef<Drag | null>(null);
  const focusNext = useRef<string | null>(null);
  const itemsNow = useRef(items);
  const transportNow = useRef(transport);

  useEffect(() => {
    itemsNow.current = items;
    transportNow.current = transport;
  });

  const ready = items.filter((item) => item.status === 'done').length;
  const failed = items.filter((item) => item.status === 'error').length;
  const pending = items.length - ready - failed;
  const order = items.map((item) => item.key).join(',');

  useEffect(() => {
    onStatus?.({ ready, pending, failed });
  }, [onStatus, ready, pending, failed]);

  useEffect(() => {
    const urls = localUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const patch = useCallback((key: string, change: Partial<Item>) => {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));
  }, []);

  /** Uma foto por vez: preparar várias fotos de 12 MP juntas derruba a aba no celular. */
  const pump = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    for (let key = queue.current.shift(); key !== undefined; key = queue.current.shift()) {
      const file = files.current.get(key);
      if (!file || removed.current.has(key)) continue;
      try {
        patch(key, { status: 'preparing', progress: 0, error: undefined });
        const photo = await prepare(file, (percent) => patch(key, { progress: Math.round(percent * 0.6) }));
        if (removed.current.has(key)) continue;

        const url = URL.createObjectURL(photo.thumb);
        localUrls.current.set(key, url);
        patch(key, { status: 'sending', progress: 65, preview: url });

        if (slots.current.length === 0) {
          // Um pedido cobre esta foto e as que ainda esperam na fila.
          const count = Math.min(MAX_PHOTOS, 1 + queue.current.filter((k) => !removed.current.has(k)).length);
          const granted = await within(transportNow.current.request(folder, count), 30_000);
          if (!Array.isArray(granted)) throw new Error('resposta inesperada');
          slots.current = granted.filter((slot) => isPhotoPath(slot?.path));
        }
        const slot = slots.current.shift();
        if (!slot) throw new Error('sem caminho para a foto');
        patch(key, { progress: 75 });

        await within(transportNow.current.send(slot, photo.full, photo.thumb, photo.contentType), 120_000);
        if (removed.current.has(key)) continue;
        files.current.delete(key);
        patch(key, { status: 'done', progress: 100, path: slot.path });
      } catch (cause) {
        if (removed.current.has(key)) continue;
        patch(key, { status: 'error', progress: 0, error: cause instanceof UnreadablePhoto ? UNREADABLE : SEND_FAILED });
      }
    }
    working.current = false;
  }, [folder, patch]);

  function addFiles(chosen: File[]) {
    const room = MAX_PHOTOS - itemsNow.current.length;
    const photos = chosen.filter((file) => file.type.startsWith('image/'));
    const accepted = photos.slice(0, Math.max(0, room));
    const notes: string[] = [];
    if (photos.length < chosen.length) notes.push('Só fotos entram aqui: o que não era foto ficou de fora.');
    if (photos.length > accepted.length) {
      const extra = photos.length - accepted.length;
      notes.push(`Cabem até ${MAX_PHOTOS} fotos por peça: ${extra === 1 ? '1 ficou' : `${extra} ficaram`} de fora.`);
    }
    setNote(notes.join(' '));
    if (accepted.length === 0) return;

    const added = accepted.map((file): Item => {
      const key = `nova-${nextKey++}`;
      files.current.set(key, file);
      queue.current.push(key);
      return { key, path: null, preview: null, status: 'waiting', progress: 0 };
    });
    setItems((current) => [...current, ...added]);
    onChange?.();
    void pump();
  }

  function retry(key: string) {
    if (!files.current.has(key)) return;
    patch(key, { status: 'waiting', progress: 0, error: undefined });
    queue.current.push(key);
    void pump();
  }

  function remove(key: string) {
    const index = items.findIndex((item) => item.key === key);
    removed.current.add(key);
    files.current.delete(key);
    const url = localUrls.current.get(key);
    if (url) {
      URL.revokeObjectURL(url);
      localUrls.current.delete(key);
    }
    focusNext.current = (items[index + 1] ?? items[index - 1])?.key ?? 'adicionar';
    snapshot();
    setItems((current) => current.filter((item) => item.key !== key));
    setNote('');
    setSaid(`Foto ${index + 1} removida.`);
    onChange?.();
  }

  // Depois de remover, o foco vai para a foto vizinha (ou para "adicionar") em vez de se perder.
  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    if (target === 'adicionar') input.current?.focus();
    else tileEls.current.get(target)?.querySelector<HTMLElement>('[data-remover]')?.focus();
  }, [order]);

  /** Guarda onde cada foto está antes de a ordem mudar, para animar o deslocamento. */
  function snapshot() {
    const rects = new Map<string, DOMRect>();
    slotEls.current.forEach((el, key) => rects.set(key, el.getBoundingClientRect()));
    before.current = rects;
  }

  function move(key: string, to: number, announce: boolean) {
    const from = itemsNow.current.findIndex((item) => item.key === key);
    if (from === -1 || to < 0 || to >= itemsNow.current.length || to === from) return;
    snapshot();
    const next = [...itemsNow.current];
    next.splice(to, 0, ...next.splice(from, 1));
    itemsNow.current = next;
    setItems(next);
    onChange?.();
    if (announce) say(to, next.length);
  }

  function say(index: number, total: number) {
    setSaid(`Foto na posição ${index + 1} de ${total}.${index === 0 ? ' Agora ela é a capa.' : ''}`);
  }

  /** Cola a foto arrastada no dedo: a posição vem do ponteiro, não do lugar dela na grade. */
  const place = useCallback(() => {
    const d = drag.current;
    if (!d?.active) return;
    const slot = slotEls.current.get(d.key)?.getBoundingClientRect();
    const tile = tileEls.current.get(d.key);
    if (!slot || !tile) return;
    tile.style.transform = `translate3d(${d.x - d.grabX - slot.left}px, ${d.y - d.grabY - slot.top}px, 0) scale(1.04)`;
  }, []);

  // Ordem mudou: as outras fotos deslizam do lugar antigo para o novo (a arrastada continua no dedo).
  useLayoutEffect(() => {
    place();
    const rects = before.current;
    before.current = null;
    if (!rects || reducedMotion()) return;
    slotEls.current.forEach((el, key) => {
      const old = rects.get(key);
      const tile = tileEls.current.get(key);
      if (!old || !tile || key === drag.current?.key) return;
      const now = el.getBoundingClientRect();
      const dx = old.left - now.left;
      const dy = old.top - now.top;
      if (dx === 0 && dy === 0) return;
      tile.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        duration: 220,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      });
    });
  }, [order, place]);

  // Com a foto na mão, o dedo não rola a página.
  useEffect(() => {
    const el = root.current; // existe desde o início, mesmo antes da primeira foto
    if (!el) return;
    const hold = (e: TouchEvent) => {
      if (drag.current?.active && e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchmove', hold, { passive: false });
    return () => el.removeEventListener('touchmove', hold);
  }, []);

  useEffect(() => () => window.clearTimeout(drag.current?.timer), []);

  function activate() {
    const d = drag.current;
    if (!d || d.active) return;
    d.active = true;
    setDraggingKey(d.key);
    if (d.touch) navigator.vibrate?.(8);
    place();
  }

  function pointerDown(e: React.PointerEvent<HTMLDivElement>, key: string) {
    if (e.button !== 0 || items.length < 2 || drag.current) return;
    const slot = slotEls.current.get(key)?.getBoundingClientRect();
    if (!slot) return;
    const touch = e.pointerType !== 'mouse';
    drag.current = {
      key, touch, active: false, timer: 0, pointerId: e.pointerId,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
      grabX: e.clientX - slot.left, grabY: e.clientY - slot.top,
    };
    if (touch) {
      // No toque, segurar um instante pega a foto; arrastar direto continua rolando a página.
      drag.current.timer = window.setTimeout(activate, 280);
    } else {
      e.preventDefault(); // sem seleção de texto nem "fantasma" da imagem
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  }

  function pointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.active) {
      if (Math.hypot(d.x - d.startX, d.y - d.startY) < (d.touch ? 10 : 6)) return;
      if (d.touch) {
        endDrag(); // moveu antes de "pegar": é rolagem
        return;
      }
      activate();
    }
    place();
    const now = itemsNow.current;
    const over = now.findIndex((item) => {
      const r = slotEls.current.get(item.key)?.getBoundingClientRect();
      return r !== undefined && d.x >= r.left && d.x <= r.right && d.y >= r.top && d.y <= r.bottom;
    });
    if (over !== -1 && now[over].key !== d.key) move(d.key, over, false);
  }

  function endDrag() {
    const d = drag.current;
    if (!d) return;
    window.clearTimeout(d.timer);
    drag.current = null;
    if (!d.active) return;
    setDraggingKey(null);
    const tile = tileEls.current.get(d.key);
    if (tile) {
      const from = tile.style.transform;
      tile.style.transform = '';
      if (!reducedMotion()) {
        tile.animate([{ transform: from }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      }
    }
    const index = itemsNow.current.findIndex((item) => item.key === d.key);
    if (index !== -1) say(index, itemsNow.current.length);
  }

  const full = items.length >= MAX_PHOTOS;
  const picker = (
    <input
      ref={input}
      id={inputId}
      type="file"
      accept="image/*"
      multiple
      aria-invalid={error ? true : undefined}
      aria-describedby={`${inputId}-dica${error ? ` ${errorId}` : ''}`}
      onChange={(e) => {
        addFiles(Array.from(e.target.files ?? []));
        e.target.value = ''; // escolher a mesma foto de novo volta a disparar
      }}
      className="peer sr-only"
    />
  );

  return (
    <div ref={root}>
      {items.length === 0 ? (
        <label
          className={`relative flex min-h-40 cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-[1.5px] border-dashed bg-paper px-4 py-6 text-center transition-colors duration-150 ease-out hover:bg-well has-focus-visible:outline-2 has-focus-visible:outline-offset-[3px] has-focus-visible:outline-ink ${
            error ? 'border-accent' : 'border-ink'
          }`}
        >
          {picker}
          <svg {...ICON} width={28} height={28}>
            <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.4-2h6.2l1.4 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
            <circle cx="12" cy="13" r="3.4" />
          </svg>
          <span className="mt-1 font-semibold">Adicionar fotos</span>
          <span className="text-sm text-ink-soft">Tire agora ou escolha da galeria</span>
        </label>
      ) : (
        <ul role="list" className="grid grid-cols-3 gap-x-2 gap-y-1 sm:gap-x-3">
          {items.map((item, index) => {
            const number = index + 1;
            const busy = item.status === 'waiting' || item.status === 'preparing' || item.status === 'sending';
            const lifted = draggingKey === item.key;
            return (
              <li
                key={item.key}
                ref={(el) => {
                  if (el) slotEls.current.set(item.key, el);
                  else slotEls.current.delete(item.key);
                }}
                className={lifted ? 'relative z-10' : 'relative'}
              >
                <div
                  ref={(el) => {
                    if (el) tileEls.current.set(item.key, el);
                    else tileEls.current.delete(item.key);
                  }}
                  className="relative will-change-transform"
                >
                  <div
                    onPointerDown={(e) => pointerDown(e, item.key)}
                    onPointerMove={pointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onContextMenu={(e) => {
                      if (drag.current) e.preventDefault();
                    }}
                    className={`relative aspect-[3/4] touch-pan-y overflow-hidden rounded-card bg-well select-none [-webkit-touch-callout:none] ${
                      items.length < 2 ? '' : lifted ? 'cursor-grabbing shadow-sheet' : 'cursor-grab'
                    }`}
                  >
                    {item.preview && (
                      <img
                        src={item.preview}
                        alt={`Foto ${number}${index === 0 ? ', capa' : ''}`}
                        draggable={false}
                        decoding="async"
                        className={`pointer-events-none size-full object-cover transition-opacity duration-150 ease-out ${
                          item.status === 'done' ? '' : 'opacity-45'
                        }`}
                      />
                    )}

                    {index === 0 && (
                      <span className="caps pointer-events-none absolute top-2 left-2 inline-flex h-6 items-center rounded-full bg-ink px-2.5 text-paper">
                        Capa
                      </span>
                    )}

                    {busy && (
                      <div className="pointer-events-none absolute inset-x-2 bottom-2">
                        <p className="mx-auto w-fit rounded-full bg-paper px-2 py-0.5 text-xs font-semibold">{STEP_LABEL[item.status as keyof typeof STEP_LABEL]}…</p>
                        <div
                          role="progressbar"
                          aria-label={`${STEP_LABEL[item.status as keyof typeof STEP_LABEL]} a foto ${number}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={item.progress}
                          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper"
                        >
                          <div
                            className="h-full origin-left rounded-full bg-ink transition-transform duration-300 ease-out"
                            style={{ transform: `scaleX(${Math.max(4, item.progress) / 100})` }}
                          />
                        </div>
                      </div>
                    )}

                    {item.status === 'error' && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => retry(item.key)}
                        aria-describedby={`${inputId}-erro-${item.key}`}
                        className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-card px-1 pt-6 text-center -outline-offset-2"
                      >
                        <span className="grid size-10 place-items-center rounded-full bg-paper text-accent">
                          <svg {...ICON}>
                            <path d="M19 12a7 7 0 1 1-2.1-5" />
                            <path d="M19.5 4v4h-4" />
                          </svg>
                        </span>
                        <span className="rounded-full bg-paper px-2 py-0.5 text-xs leading-tight font-semibold">Tentar de novo</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    data-remover
                    onClick={() => remove(item.key)}
                    aria-label={`Remover a foto ${number}`}
                    className="group absolute top-0 right-0 grid size-11 place-items-center rounded-full"
                  >
                    <span className="grid size-7 place-items-center rounded-full bg-paper text-ink shadow-lift transition-colors duration-150 ease-out group-hover:bg-ink group-hover:text-paper">
                      <svg {...ICON} width={14} height={14} strokeWidth={2}>
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </span>
                  </button>

                  {items.length > 1 && (
                    <div className="flex">
                      {([-1, 1] as const).map((step) => {
                        const blocked = index + step < 0 || index + step >= items.length;
                        return (
                          <button
                            key={step}
                            type="button"
                            aria-disabled={blocked}
                            aria-label={`Mover a foto ${number} para ${step === -1 ? 'a esquerda' : 'a direita'}`}
                            onClick={() => move(item.key, index + step, true)}
                            className="grid h-11 flex-1 place-items-center rounded-full transition-colors duration-150 ease-out hover:bg-well aria-disabled:cursor-default aria-disabled:opacity-25 aria-disabled:hover:bg-transparent"
                          >
                            <svg {...ICON}>
                              <path d={step === -1 ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} />
                            </svg>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {item.status === 'error' && (
                    <p id={`${inputId}-erro-${item.key}`} className="sr-only">
                      {item.error}
                    </p>
                  )}
                </div>
              </li>
            );
          })}

          {!full && (
            <li>
              <label className="relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-[1.5px] border-dashed border-ink bg-paper text-center transition-colors duration-150 ease-out hover:bg-well has-focus-visible:outline-2 has-focus-visible:outline-offset-[3px] has-focus-visible:outline-ink">
                {picker}
                <svg {...ICON} width={24} height={24}>
                  <path d="M12 5v14M5 12h14" />
                </svg>
                <span className="text-sm font-semibold">Adicionar</span>
              </label>
            </li>
          )}
        </ul>
      )}

      <p id={`${inputId}-dica`} className="mt-2 text-sm text-ink-soft">
        {items.length === 0
          ? `Até ${MAX_PHOTOS} fotos. A primeira é a capa da peça.`
          : `${items.length} de ${MAX_PHOTOS} fotos. A primeira é a capa${items.length > 1 ? ': segure e arraste, ou use as setas, para mudar a ordem' : ''}.`}
      </p>

      <div role="alert">
        {failed > 0 && (
          <p className="mt-2 text-sm font-semibold text-accent">
            {items.find((item) => item.status === 'error')?.error}
          </p>
        )}
        {note && <p className="mt-2 text-sm font-semibold">{note}</p>}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>

      {items.map((item) => item.path && <input key={item.key} type="hidden" name="photo" value={item.path} />)}
    </div>
  );
}
