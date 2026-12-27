'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createVideoUploadsAction, type VideoUpload } from '@/app/painel/(protegido)/pecas/actions';
import { mediaUrl } from '@/lib/photos';
import {
  isVideoPath, MAX_VIDEO_BYTES, MAX_VIDEOS, VIDEO_MIME_BY_EXT, videoExtensionFromMimeOrName,
  type VideoExtension,
} from '@/lib/products/form';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

export type VideoTransport = {
  request: (folder: string, extensions: VideoExtension[]) => Promise<VideoUpload[]>;
  send: (slot: VideoUpload, file: File, contentType: string) => Promise<void>;
};

const storageTransport: VideoTransport = {
  request: (folder, extensions) => createVideoUploadsAction(folder, extensions),
  async send(slot, file, contentType) {
    const bucket = createSupabaseBrowserClient().storage.from('fotos');
    const { error } = await bucket.uploadToSignedUrl(slot.path, slot.token, file, {
      contentType,
      cacheControl: '31536000',
    });
    if (error) throw error;
  },
};

export type VideoPickerStatus = { ready: number; pending: number; failed: number };

type Item = {
  key: string;
  path: string | null;
  preview: string | null;
  status: 'waiting' | 'sending' | 'done' | 'error';
  error?: string;
};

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

const SEND_FAILED = 'O vídeo não foi enviado. Confira a internet e tente de novo.';

function within<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('tempo esgotado')), ms);
    work.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

let nextKey = 0;

type Props = {
  folder: string;
  initial: string[];
  error?: string;
  errorId: string;
  inputId: string;
  onStatus?: (status: VideoPickerStatus) => void;
  onChange?: () => void;
  transport?: VideoTransport;
};

export function VideoPicker({ folder, initial, error, errorId, inputId, onStatus, onChange, transport = storageTransport }: Props) {
  const [items, setItems] = useState<Item[]>(() =>
    initial.map((path) => ({ key: `video-salvo-${path}`, path, preview: mediaUrl(path), status: 'done' })),
  );
  const [note, setNote] = useState('');
  const [said, setSaid] = useState('');

  const files = useRef(new Map<string, { file: File; ext: VideoExtension }>());
  const removed = useRef(new Set<string>());
  const queue = useRef<string[]>([]);
  const working = useRef(false);
  const localUrls = useRef(new Map<string, string>());
  const input = useRef<HTMLInputElement>(null);
  const itemsNow = useRef(items);
  const transportNow = useRef(transport);

  useEffect(() => {
    itemsNow.current = items;
    transportNow.current = transport;
  });

  const ready = items.filter((item) => item.status === 'done').length;
  const failed = items.filter((item) => item.status === 'error').length;
  const pending = items.length - ready - failed;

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

  const pump = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    for (let key = queue.current.shift(); key !== undefined; key = queue.current.shift()) {
      const entry = files.current.get(key);
      if (!entry || removed.current.has(key)) continue;
      try {
        patch(key, { status: 'sending', error: undefined });
        const granted = await within(transportNow.current.request(folder, [entry.ext]), 30_000);
        const slot = Array.isArray(granted) ? granted.find((s) => isVideoPath(s?.path)) : undefined;
        if (!slot) throw new Error('sem caminho para o vídeo');
        if (removed.current.has(key)) continue;

        await within(transportNow.current.send(slot, entry.file, VIDEO_MIME_BY_EXT[entry.ext]), 180_000);
        if (removed.current.has(key)) continue;
        files.current.delete(key);
        patch(key, { status: 'done', path: slot.path });
      } catch {
        if (removed.current.has(key)) continue;
        patch(key, { status: 'error', error: SEND_FAILED });
      }
    }
    working.current = false;
  }, [folder, patch]);

  function addFiles(chosen: File[]) {
    const room = Math.max(0, MAX_VIDEOS - itemsNow.current.length);
    const notes: string[] = [];
    const valid: { file: File; ext: VideoExtension }[] = [];
    let badFormat = 0;
    let tooLarge = 0;

    for (const file of chosen) {
      const ext = videoExtensionFromMimeOrName(file.type, file.name);
      if (!ext) {
        badFormat++;
        continue;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        tooLarge++;
        continue;
      }
      valid.push({ file, ext });
    }

    const accepted = valid.slice(0, room);
    if (badFormat > 0) notes.push('Envie vídeo em MP4, MOV ou WebM.');
    if (tooLarge > 0) notes.push(`Cada vídeo precisa ter até ${MAX_VIDEO_BYTES / 1024 / 1024} MB.`);
    if (valid.length > accepted.length) {
      const extra = valid.length - accepted.length;
      notes.push(`Cabem até ${MAX_VIDEOS} vídeos por peça: ${extra === 1 ? '1 ficou' : `${extra} ficaram`} de fora.`);
    }
    setNote(notes.join(' '));
    if (accepted.length === 0) return;

    const added = accepted.map(({ file, ext }): Item => {
      const key = `video-novo-${nextKey++}`;
      const preview = URL.createObjectURL(file);
      localUrls.current.set(key, preview);
      files.current.set(key, { file, ext });
      queue.current.push(key);
      return { key, path: null, preview, status: 'waiting' };
    });
    setItems((current) => [...current, ...added]);
    onChange?.();
    void pump();
  }

  function retry(key: string) {
    if (!files.current.has(key)) return;
    patch(key, { status: 'waiting', error: undefined });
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
    setItems((current) => current.filter((item) => item.key !== key));
    setNote('');
    setSaid(`Vídeo ${index + 1} removido.`);
    onChange?.();
  }

  function move(key: string, to: number) {
    const from = itemsNow.current.findIndex((item) => item.key === key);
    if (from === -1 || to < 0 || to >= itemsNow.current.length || to === from) return;
    const next = [...itemsNow.current];
    next.splice(to, 0, ...next.splice(from, 1));
    itemsNow.current = next;
    setItems(next);
    setSaid(`Vídeo na posição ${to + 1} de ${next.length}.`);
    onChange?.();
  }

  const full = items.length >= MAX_VIDEOS;
  const picker = (
    <input
      ref={input}
      id={inputId}
      type="file"
      accept="video/mp4,video/quicktime,video/webm"
      multiple
      aria-invalid={error ? true : undefined}
      aria-describedby={`${inputId}-dica${error ? ` ${errorId}` : ''}`}
      onChange={(e) => {
        addFiles(Array.from(e.target.files ?? []));
        e.target.value = '';
      }}
      className="peer sr-only"
    />
  );

  return (
    <div>
      {items.length === 0 ? (
        <label
          className={`relative flex min-h-24 cursor-pointer items-center gap-3 rounded-card border-[1.5px] border-dashed bg-paper px-4 py-4 transition-colors duration-150 ease-out hover:bg-well has-focus-visible:outline-2 has-focus-visible:outline-offset-[3px] has-focus-visible:outline-ink ${
            error ? 'border-accent' : 'border-ink'
          }`}
        >
          {picker}
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-well text-ink">
            <svg {...ICON}>
              <rect x="3" y="6" width="13" height="12" rx="2" />
              <path d="M16 10l5-3v10l-5-3z" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block font-semibold">Adicionar vídeo (opcional)</span>
            <span className="block text-sm text-ink-soft">MP4, MOV ou WebM até 50 MB</span>
          </span>
        </label>
      ) : (
        <ul role="list" className="grid grid-cols-2 gap-3">
          {items.map((item, index) => {
            const number = index + 1;
            const busy = item.status === 'waiting' || item.status === 'sending';
            return (
              <li key={item.key} className="relative">
                <div className="relative aspect-[3/4] overflow-hidden rounded-card bg-ink">
                  {item.preview && (
                    <video
                      src={item.preview}
                      controls={item.status === 'done'}
                      playsInline
                      muted
                      preload="metadata"
                      className={`size-full object-contain ${item.status === 'done' ? '' : 'opacity-50'}`}
                    />
                  )}
                  {busy && (
                    <div className="pointer-events-none absolute inset-x-2 bottom-2">
                      <p className="mx-auto w-fit rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink">
                        {item.status === 'waiting' ? 'Na fila…' : 'Enviando vídeo…'}
                      </p>
                    </div>
                  )}
                  {item.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => retry(item.key)}
                      className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-card px-2 text-center"
                    >
                      <span className="grid size-10 place-items-center rounded-full bg-paper text-accent">
                        <svg {...ICON}>
                          <path d="M19 12a7 7 0 1 1-2.1-5" />
                          <path d="M19.5 4v4h-4" />
                        </svg>
                      </span>
                      <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink">Tentar de novo</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => remove(item.key)}
                  aria-label={`Remover o vídeo ${number}`}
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
                          aria-label={`Mover o vídeo ${number} para ${step === -1 ? 'a esquerda' : 'a direita'}`}
                          onClick={() => move(item.key, index + step)}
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
                <span className="text-sm font-semibold">Adicionar vídeo</span>
              </label>
            </li>
          )}
        </ul>
      )}

      <p id={`${inputId}-dica`} className="mt-2 text-sm text-ink-soft">
        {items.length === 0
          ? `Até ${MAX_VIDEOS} vídeos da peça (aparecem depois das fotos).`
          : `${items.length} de ${MAX_VIDEOS} vídeos. Aparecem na galeria depois das fotos.`}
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

      {items.map((item) => item.path && <input key={item.key} type="hidden" name="video" value={item.path} />)}
    </div>
  );
}
