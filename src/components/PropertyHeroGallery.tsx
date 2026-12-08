import React from 'react';

export const LISTING_PLACEHOLDER_IMAGE = '/images/listing-placeholder.svg';

interface PropertyHeroGalleryProps {
  images: string[];
  title: string;
  backHref?: string;
  backLabel?: string;
  variant?: 'default' | 'omDemo';
}

export default function PropertyHeroGallery({
  images,
  title,
  variant = 'default',
}: PropertyHeroGalleryProps) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const galleryImages = images && images.length > 0 ? images : [LISTING_PLACEHOLDER_IMAGE];
  const total = galleryImages.length;

  const goPrev = () => setActiveIdx((idx) => (idx - 1 + total) % total);
  const goNext = () => setActiveIdx((idx) => (idx + 1) % total);

  const touchStart = React.useRef<{ x: number; y: number } | null>(null);
  const swiped = React.useRef(false);
  const swipeHandlers = {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      touchStart.current = { x: t.clientX, y: t.clientY };
      swiped.current = false;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = touchStart.current;
      touchStart.current = null;
      if (!start || total < 2) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        swiped.current = true;
        if (dx < 0) goNext();
        else goPrev();
      }
    },
  };
  const consumeSwipe = () => {
    if (!swiped.current) return false;
    swiped.current = false;
    return true;
  };

  const isOmDemo = variant === 'omDemo';

  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const zoomRef = React.useRef<HTMLButtonElement>(null);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'Tab' && dialogRef.current) {
        const stops = Array.from(dialogRef.current.querySelectorAll<HTMLButtonElement>('button'));
        if (!stops.length) return;
        const first = stops[0];
        const last = stops[stops.length - 1];
        const at = document.activeElement;
        if (e.shiftKey && (at === first || !dialogRef.current.contains(at))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (at === last || !dialogRef.current.contains(at))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    closeRef.current?.focus();
    const opener = zoomRef.current;
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [lightboxOpen, total]);

  return (
    <div className={`property-hero-gallery w-full${isOmDemo ? ' h-full' : ''}`}>
      <div
        className={`property-hero-gallery-main overflow-hidden bg-card relative${
          isOmDemo ? ' h-full min-h-[264px] md:min-h-[472px]' : ' aspect-[4/3] md:aspect-[3/2]'
        }`}
        style={{ touchAction: 'pan-y' }}
        {...swipeHandlers}
      >
        {isOmDemo ? (
          <button
            ref={zoomRef}
            type="button"
            onClick={() => { if (!consumeSwipe()) setLightboxOpen(true); }}
            aria-label={`View ${title} photos full size`}
            className="property-hero-gallery-zoom block w-full h-full p-0 border-0 bg-transparent cursor-zoom-in overflow-hidden"
          >
            <img
              src={galleryImages[activeIdx]}
              alt={title}
              className="w-full h-full object-cover transition-opacity duration-500"
              referrerPolicy="no-referrer"
              fetchPriority="high"
            />
          </button>
        ) : (
          <img
            src={galleryImages[activeIdx]}
            alt={title}
            className="w-full h-full object-cover transition-opacity duration-500"
            referrerPolicy="no-referrer"
            fetchPriority="high"
          />
        )}

        {total > 1 && (<>
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous image"
          className="dig-chevron-nav absolute left-4 top-1/2 -translate-y-1/2"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next image"
          className="dig-chevron-nav absolute right-4 top-1/2 -translate-y-1/2"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
        </button>

        {isOmDemo ? (
          <div
            className="property-hero-gallery-bar absolute left-0 right-0 bottom-0 flex items-center justify-center gap-4 px-5 py-[18px]"
            style={{ background: 'linear-gradient(to top, rgba(0,11,24,.75), rgba(0,11,24,0))' }}
          >
            <div className="flex items-center gap-3" role="tablist" aria-label="Gallery progress">
              {galleryImages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIdx}
                  aria-label={`Go to image ${idx + 1}`}
                  onClick={() => setActiveIdx(idx)}
                  className="w-6 h-6 -m-1.5 rounded-full border-[6px] border-solid border-transparent bg-clip-padding p-0 cursor-pointer motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:scale-125"
                  style={{
                    backgroundColor: idx === activeIdx ? '#f0c040' : 'rgba(235,242,250,.32)',
                    transitionTimingFunction: 'cubic-bezier(.16,1,.3,1)',
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          <div
            className="property-hero-gallery-chips absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2"
            role="tablist"
            aria-label="Gallery progress"
          >
            {galleryImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                aria-label={`Go to image ${idx + 1}`}
                onClick={() => setActiveIdx(idx)}
                className={`w-[18px] h-[18px] transition-all duration-200 ${
                  idx === activeIdx
                    ? 'bg-primary border border-primary'
                    : 'border border-white/40 hover:border-white/70'
                }`}
                style={idx === activeIdx ? undefined : { backgroundColor: '#001631' }}
              />
            ))}
          </div>
        )}
        </>)}
      </div>

      {isOmDemo && lightboxOpen && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${title} photos`}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-10"
          style={{ background: 'rgba(0,11,24,.94)', touchAction: 'pan-y' }}
          onClick={() => { if (!consumeSwipe()) setLightboxOpen(false); }}
          {...swipeHandlers}
        >
          <img
            src={galleryImages[activeIdx]}
            alt={title}
            className="max-w-full max-h-full object-contain"
            referrerPolicy="no-referrer"
            onClick={(e) => { e.stopPropagation(); consumeSwipe(); }}
          />

          <button
            ref={closeRef}
            type="button"
            onClick={(e) => { e.stopPropagation(); setLightboxOpen(false); }}
            aria-label="Close full size view"
            className="dig-chevron-nav absolute top-5 right-5"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>

          {total > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); goPrev(); }}
                aria-label="Previous image"
                className="dig-chevron-nav absolute left-4 md:left-8 top-1/2 -translate-y-1/2"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); goNext(); }}
                aria-label="Next image"
                className="dig-chevron-nav absolute right-4 md:right-8 top-1/2 -translate-y-1/2"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
              </button>
            </>
          )}

          {total > 1 && (
            <span
              className="absolute bottom-6 left-1/2 -translate-x-1/2 font-mono text-[11px] tracking-[0.2em] tabular-nums"
              style={{ color: 'rgba(235,242,250,.65)' }}
            >
              {String(activeIdx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
