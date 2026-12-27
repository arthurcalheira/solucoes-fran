'use client';

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { mediaUrl, photoUrl } from '@/lib/photos';
import { PhotoViewer } from './PhotoViewer';

type GalleryProps = {
  /** Caminhos das fotos no storage, já na ordem (a primeira é a capa). */
  photos: string[];
  /** Caminhos dos vídeos no storage, exibidos depois das fotos. */
  videos?: string[];
  title: string;
  /** Selo de status sobre a foto, como nos cards. */
  badge?: ReactNode;
};

type Slide = { type: 'photo'; path: string; photoIndex: number } | { type: 'video'; path: string; videoIndex: number };

export function Gallery({ photos, videos = [], title, badge }: GalleryProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const zoomButton = useRef<HTMLButtonElement>(null);

  const slides: Slide[] = [
    ...photos.map((path, photoIndex) => ({ type: 'photo' as const, path, photoIndex })),
    ...videos.map((path, videoIndex) => ({ type: 'video' as const, path, videoIndex })),
  ];
  const many = slides.length > 1;
  const activeSlide = slides[active];

  function goTo(index: number) {
    const el = scroller.current;
    if (!el) return;
    // Sem `behavior`: vale o scroll-behavior do CSS, que a regra global de movimento reduzido desliga.
    el.scrollTo({ left: Math.max(0, Math.min(slides.length - 1, index)) * el.clientWidth });
  }

  function onScroll() {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    const index = Math.round(el.scrollLeft / el.clientWidth);
    if (index !== active) setActive(index);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    goTo(active + (e.key === 'ArrowRight' ? 1 : -1));
  }

  function closeZoom(photoIndex: number) {
    setZoomOpen(false);
    goTo(photoIndex);
    zoomButton.current?.focus();
  }

  if (slides.length === 0) {
    return (
      <div className="relative grid aspect-[3/4] w-full max-h-[75svh] place-items-center rounded-card bg-well lg:max-h-none">
        <span className="caps text-ink-soft">Sem foto</span>
        {badge && <div className="absolute top-3 left-3">{badge}</div>}
      </div>
    );
  }

  return (
    <div className="lg:flex lg:flex-row-reverse lg:gap-3">
      <div className="relative min-w-0 lg:flex-1">
        <div
          ref={scroller}
          role="group"
          aria-roledescription="carrossel"
          aria-label={`Fotos e vídeos de ${title}`}
          tabIndex={many ? 0 : undefined}
          onScroll={many ? onScroll : undefined}
          onKeyDown={many ? onKeyDown : undefined}
          className="flex aspect-[3/4] max-h-[75svh] w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth rounded-card bg-well lg:max-h-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((slide, i) =>
            slide.type === 'photo' ? (
              <img
                key={slide.path}
                src={photoUrl(slide.path)}
                alt={`Foto ${slide.photoIndex + 1} de ${title}`}
                width={1200}
                height={1600}
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : undefined}
                decoding="async"
                draggable={false}
                className="size-full shrink-0 snap-center object-contain"
              />
            ) : (
              <div key={slide.path} className="grid size-full shrink-0 snap-center place-items-center bg-ink">
                <video
                  src={mediaUrl(slide.path)}
                  aria-label={`Vídeo ${slide.videoIndex + 1} de ${title}`}
                  controls
                  playsInline
                  preload="metadata"
                  className="size-full object-contain"
                />
              </div>
            ),
          )}
        </div>
        {badge && <div className="pointer-events-none absolute top-3 left-3">{badge}</div>}
        {activeSlide?.type === 'photo' && (
          <button
            ref={zoomButton}
            type="button"
            aria-haspopup="dialog"
            onClick={() => setZoomOpen(true)}
            className="absolute top-3 right-3 flex min-h-11 items-center gap-1.5 rounded-full bg-cream pr-4 pl-3 text-[0.9375rem] font-medium text-ink transition-opacity duration-150 ease-out hover:opacity-90"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l5 5M11 8.5v5M8.5 11h5" />
            </svg>
            Ampliar
          </button>
        )}
        {many && (
          <div aria-hidden="true" className="pointer-events-none absolute right-0 bottom-3 left-0 flex justify-center gap-[7px] lg:hidden">
            {slides.map((slide, i) => (
              <i key={slide.path} className={`size-2 rounded-full border ${i === active ? 'border-wine bg-wine' : 'border-ink-soft bg-cream'}`} />
            ))}
          </div>
        )}
      </div>

      {many && (
        <ul role="list" className="mt-2 flex gap-2 lg:mt-0 lg:w-16 lg:shrink-0 lg:flex-col">
          {slides.map((slide, i) => (
            <li key={slide.path} className="w-12 lg:w-full">
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-label={
                  slide.type === 'photo'
                    ? `Mostrar foto ${slide.photoIndex + 1} de ${photos.length}`
                    : `Mostrar vídeo ${slide.videoIndex + 1} de ${videos.length}`
                }
                aria-current={i === active ? 'true' : undefined}
                className="block w-full scroll-mb-28 overflow-hidden rounded-[10px] bg-well opacity-60 transition-opacity duration-150 ease-out hover:opacity-100 aria-[current=true]:opacity-100 aria-[current=true]:ring-2 aria-[current=true]:ring-ink"
              >
                {slide.type === 'photo' ? (
                  <img
                    src={photoUrl(slide.path, 'thumb')}
                    alt=""
                    width={150}
                    height={200}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="aspect-[3/4] w-full object-cover"
                  />
                ) : (
                  <span className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 bg-ink text-cream">
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5.5v13l11-6.5z" />
                    </svg>
                    <span className="text-[10px] font-semibold tracking-wide uppercase">Vídeo</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {photos.length > 0 && (
        <PhotoViewer
          photos={photos}
          title={title}
          open={zoomOpen}
          startIndex={activeSlide?.type === 'photo' ? activeSlide.photoIndex : 0}
          onClose={closeZoom}
        />
      )}
    </div>
  );
}
