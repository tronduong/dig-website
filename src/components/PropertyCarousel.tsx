import React from 'react';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import type { Listing } from '../lib/listingTypes';
import { displayListingTitle } from '../lib/listingTitle';

interface PropertyCarouselProps {
  properties: Listing[];
}

const cleanTitle = displayListingTitle;

const DESKTOP_BREAKPOINT = 1024;
const AUTO_SCROLL_PX_PER_MS = 0.04;
const RESUME_DELAY_MS = 3000;
const CARD_WIDTH = 360;
const CARD_GAP = 24;

function PropertyCard({
  property,
  cardRef,
  style = {},
}: {
  property: Listing;
  cardRef?: (el: HTMLAnchorElement | null) => void;
  style?: React.CSSProperties;
}) {
  const inEscrow = property.status === 'In Escrow';

  return (
    <a
      ref={cardRef}
      href={`/properties/${property.id}`}
      draggable={false}
      className="service-page-carousel-card group shrink-0 flex flex-col border hover:border-[#f0c040]/50 transition-colors"
      style={{
        background: '#001c3f',
        borderColor: 'rgba(235,242,250,.14)',
        ...style,
      }}
    >
      <div
        className="service-page-carousel-card-image aspect-[16/9] overflow-hidden relative shrink-0"
        style={{ background: 'var(--background-deep)' }}
      >
        <img
          src={property.image}
          alt={cleanTitle(property.title)}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
        />
        {inEscrow && <span className="dig-escrow-tag">In Escrow</span>}
      </div>

      <div className="service-page-carousel-card-body p-[20px] flex flex-col gap-4 flex-1">
        <div className="flex items-center gap-2" style={{ color: 'rgba(235,242,250,.7)' }}>
          <MapPin size={13} className="text-primary shrink-0" />
          <span className="text-[13px] uppercase tracking-widest font-black truncate">{property.location}</span>
        </div>

        <h3 className="service-page-carousel-card-title font-black tracking-tight group-hover:text-primary transition-colors">
          {cleanTitle(property.title)}
        </h3>
      </div>
    </a>
  );
}

export default function PropertyCarousel({ properties }: PropertyCarouselProps) {
  const [isDesktop, setIsDesktop] = React.useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [mobileAtEnd, setMobileAtEnd] = React.useState(false);
  const [mobileAtStart, setMobileAtStart] = React.useState(true);

  const viewportRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const mobileScrollRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLAnchorElement | null)[]>([]);

  const offsetRef = React.useRef(0);
  const pausedRef = React.useRef(false);
  const resumeTimeoutRef = React.useRef<number | undefined>(undefined);
  const dragRef = React.useRef<{ startX: number; startOffset: number } | null>(null);
  const rafRef = React.useRef<number | undefined>(undefined);
  const lastTsRef = React.useRef<number | undefined>(undefined);
  const loopWidthRef = React.useRef(0);

  React.useEffect(() => {
    const mqDesktop = window.matchMedia(`(min-width: ${DESKTOP_BREAKPOINT}px)`);
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setIsDesktop(mqDesktop.matches);
      setReducedMotion(mqMotion.matches);
    };
    update();
    mqDesktop.addEventListener('change', update);
    mqMotion.addEventListener('change', update);
    return () => {
      mqDesktop.removeEventListener('change', update);
      mqMotion.removeEventListener('change', update);
    };
  }, []);

  const tickerActive = isDesktop === true && !reducedMotion;
  const beforeLoad = isDesktop === null;
  const displayProperties = tickerActive || beforeLoad ? [...properties, ...properties] : properties;

  const measureLoopWidth = React.useCallback(() => {
    if (trackRef.current) {
      loopWidthRef.current = trackRef.current.scrollWidth / 2;
    }
  }, []);

  React.useEffect(() => {
    if (!tickerActive) return;
    measureLoopWidth();
    window.addEventListener('resize', measureLoopWidth);
    return () => window.removeEventListener('resize', measureLoopWidth);
  }, [tickerActive, properties.length, measureLoopWidth]);

  const updateFocusStates = React.useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const viewportRect = viewport.getBoundingClientRect();
    const centerX = viewportRect.left + viewportRect.width / 2;
    cardRefs.current.forEach((card) => {
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const distance = Math.abs(cardCenter - centerX);
      const proximity = Math.max(0, 1 - distance / (viewportRect.width / 2));
      card.style.setProperty('--focus', proximity.toFixed(3));
    });
  }, []);

  React.useEffect(() => {
    if (!tickerActive) return;
    const step = (ts: number) => {
      if (lastTsRef.current == null) lastTsRef.current = ts;
      const dt = ts - lastTsRef.current;
      lastTsRef.current = ts;
      const viewport = viewportRef.current;
      const hovering = !!viewport && viewport.matches(':hover');
      const focused = !!viewport && viewport.contains(document.activeElement);
      if (!pausedRef.current && !hovering && !focused && loopWidthRef.current > 0) {
        offsetRef.current += dt * AUTO_SCROLL_PX_PER_MS;
        if (offsetRef.current >= loopWidthRef.current) {
          offsetRef.current -= loopWidthRef.current;
        }
        if (trackRef.current) {
          trackRef.current.style.transform = `translateX(${-offsetRef.current}px)`;
        }
      }
      updateFocusStates();
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = undefined;
    };
  }, [tickerActive, updateFocusStates]);

  const pause = () => {
    pausedRef.current = true;
  };

  const scheduleResume = () => {
    if (resumeTimeoutRef.current) window.clearTimeout(resumeTimeoutRef.current);
    resumeTimeoutRef.current = window.setTimeout(() => {
      pausedRef.current = false;
    }, RESUME_DELAY_MS);
  };

  const setTrackOffset = (next: number) => {
    const loopWidth = loopWidthRef.current;
    const wrapped = loopWidth > 0 ? ((next % loopWidth) + loopWidth) % loopWidth : next;
    offsetRef.current = wrapped;
    if (trackRef.current) {
      trackRef.current.style.transform = `translateX(${-wrapped}px)`;
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!tickerActive) return;
    pause();
    dragRef.current = { startX: e.clientX, startOffset: offsetRef.current };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!tickerActive || !dragRef.current) return;
    const delta = e.clientX - dragRef.current.startX;
    setTrackOffset(dragRef.current.startOffset - delta);
  };

  const handlePointerUp = () => {
    if (!tickerActive || !dragRef.current) return;
    dragRef.current = null;
    scheduleResume();
  };

  const nudge = (dir: 1 | -1) => {
    pause();
    const cardStep = loopWidthRef.current / properties.length;
    if (trackRef.current) {
      trackRef.current.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)';
      window.setTimeout(() => {
        if (trackRef.current) trackRef.current.style.transition = '';
      }, 500);
    }
    setTrackOffset(offsetRef.current + dir * cardStep);
    scheduleResume();
  };

  React.useEffect(() => {
    if (tickerActive) return;
    const el = mobileScrollRef.current;
    if (!el) return;
    const onScroll = () => {
      setMobileAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
      setMobileAtStart(el.scrollLeft <= 8);
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [tickerActive]);

  const scrollMobile = (dir: 1 | -1) => {
    const el = mobileScrollRef.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    const step = card ? card.offsetWidth + 24 : el.clientWidth;
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section
      className="service-page-properties-carousel-section overflow-hidden"
      style={{ background: '#002855', borderTop: '1px solid rgba(235,242,250,.14)' }}
    >
      <style>{`
        @property --hover {
          syntax: '<number>';
          inherits: false;
          initial-value: 0;
        }
        .service-page-carousel-card {
          --hover: 0;
          box-shadow: 0 8px 16px -10px rgba(0,0,0,.55), inset 0 3px 0 #f0c040, inset 0 -3px 0 #f0c040;
          transition: transform .3s cubic-bezier(.16,1,.3,1), box-shadow .3s ease, --hover .3s ease;
        }
        .service-page-carousel-card:hover {
          --hover: 1;
          transform: translateY(-8px);
          box-shadow: 0 20px 36px -14px rgba(0,0,0,.65), inset 0 3px 0 #f0c040, inset 0 -3px 0 #f0c040;
        }
        .service-page-carousel-prev,
        .service-page-carousel-next {
          transition: border-color .2s ease, color .2s ease;
        }
        .service-page-carousel-prev:hover,
        .service-page-carousel-next:hover {
          border-color: #f0c040 !important;
          color: #f0c040 !important;
        }
        .service-page-properties-carousel-section { padding: 48px 0; }
        @media (max-width: 1023.98px) {
          .service-page-properties-carousel-section { padding-bottom: 12px; }
        }
      `}</style>
      <div className="container mx-auto px-6">
        <div className="service-page-carousel-header flex items-end justify-between gap-6 mb-6 md:mb-16">
          <div className="service-page-carousel-heading-group">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-px w-10 bg-primary" />
              <span className="text-primary text-[14px] font-black tracking-[0em] uppercase">Current Listings</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight leading-none">
              Active Properties
            </h2>
          </div>
        </div>

        {(tickerActive || beforeLoad) && (
          <div className={beforeLoad ? 'hidden lg:block lg:motion-reduce:hidden' : undefined} style={{ position: 'relative' }}>
            <div
              ref={viewportRef}
              className="service-page-carousel-viewport overflow-hidden cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'pan-y' }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            >
              <div
                ref={trackRef}
                className="service-page-carousel-track flex"
                style={{ gap: `${CARD_GAP}px`, willChange: 'transform' }}
              >
                {displayProperties.map((property, i) => (
                  <PropertyCard
                    key={`${property.id}-${i}`}
                    property={property}
                    cardRef={(el) => {
                      cardRefs.current[i] = el;
                    }}
                    style={{
                      width: `${CARD_WIDTH}px`,
                      opacity: 'calc(0.55 + 0.45 * var(--focus, 1))',
                      transform:
                        'scale(calc(1 + 0.05 * var(--focus, 1))) translateY(calc(var(--hover, 0) * -8px))',
                      transition: 'opacity .2s linear',
                    }}
                  />
                ))}
              </div>
            </div>
            <button
              onClick={() => nudge(-1)}
              aria-label="Previous properties"
              className="service-page-carousel-prev flex items-center justify-center rounded-full hover:border-[#f0c040] hover:text-[#f0c040] transition-colors"
              style={{
                position: 'absolute',
                left: '-22px',
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 2,
                width: '44px',
                height: '44px',
                border: '1px solid rgba(235,242,250,.3)',
                background: '#001631',
                color: '#ebf2fa',
              }}
            >
              <ArrowLeft size={16} />
            </button>
            <button
              onClick={() => nudge(1)}
              aria-label="Next properties"
              className="service-page-carousel-next flex items-center justify-center rounded-full hover:border-[#f0c040] hover:text-[#f0c040] transition-colors"
              style={{
                position: 'absolute',
                right: '-22px',
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 2,
                width: '44px',
                height: '44px',
                border: '1px solid rgba(235,242,250,.3)',
                background: '#001631',
                color: '#ebf2fa',
              }}
            >
              <ArrowRight size={16} />
            </button>
          </div>
        )}
        {!tickerActive && (
          <div className={beforeLoad ? 'relative lg:hidden lg:motion-reduce:block' : 'relative'}>
            <div
              ref={mobileScrollRef}
              className="service-page-carousel-mobile-scroller flex overflow-x-auto gap-6 -mx-6 px-6 pb-2"
              style={{ scrollSnapType: 'x mandatory', scrollbarWidth: 'none', overscrollBehaviorX: 'contain' }}
            >
              {properties.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  style={{ width: '85vw', maxWidth: '420px', scrollSnapAlign: 'center' }}
                />
              ))}
            </div>
            {properties.length > 1 && !mobileAtStart && (
              <button
                type="button"
                onClick={() => scrollMobile(-1)}
                aria-label="Previous listing"
                className="dig-chevron-nav service-page-carousel-mobile-prev absolute -left-3 top-1/2 -translate-y-1/2"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
            )}
            {properties.length > 1 && !mobileAtEnd && (
              <button
                type="button"
                onClick={() => scrollMobile(1)}
                aria-label="Next listing"
                className="dig-chevron-nav service-page-carousel-mobile-next absolute -right-3 top-1/2 -translate-y-1/2"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
              </button>
            )}
          </div>
        )}

        <div
          className={`service-page-carousel-footer flex flex-row items-center justify-between gap-4 ${beforeLoad ? 'mt-6 pt-6 lg:mt-16 lg:pt-10 lg:motion-reduce:mt-6 lg:motion-reduce:pt-6' : tickerActive ? 'mt-16 pt-10' : 'mt-6 pt-6'}`}
          style={{ borderTop: '1px solid rgba(235,242,250,.14)' }}
        >
          <span className="text-[11px] sm:text-[13px] uppercase tracking-widest font-black" style={{ color: 'rgba(235,242,250,.7)' }}>
            {properties.length} Active {properties.length === 1 ? 'Listing' : 'Listings'}
          </span>
          <a
            href="/properties"
            className="service-page-carousel-view-all inline-flex items-center gap-3 min-h-12 text-[11px] font-black uppercase tracking-widest text-primary hover:gap-5 transition-all"
          >
            View All Listings <ArrowRight size={14} />
          </a>
        </div>
      </div>
    </section>
  );
}
