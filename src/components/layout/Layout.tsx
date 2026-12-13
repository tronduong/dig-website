import React from 'react';
import { createPortal } from 'react-dom';
import {
  Menu,
  ArrowUpRight,
  Phone,
  Mail,
  Linkedin,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/src/components/ui/sheet';
import { FooterSignup } from './FooterSignup';

import digTeamLogoWhiteUrl from '../../assets/brand/dig-team-logo-white.svg?url';

const navCategories = [
  {
    name: 'What We Do',
    icon: ArrowUpRight,
    path: '/services',
    panelWidth: 460,
    items: [
      { name: 'All Services', path: '/services', icon: ArrowUpRight },
      { name: 'Multi-Tenant Investment Sales', path: '/services/retail-investment-sales', icon: ArrowUpRight },
      { name: 'Single-Tenant Net Lease', path: '/services/stnl-sales', icon: ArrowUpRight },
      { name: 'Industrial Investment Sales', path: '/services/industrial-investment-sales', icon: ArrowUpRight },
      { name: '1031 Exchange Services', path: '/services/1031-exchange-buyer-services', icon: ArrowUpRight },
    ]
  },
  {
    name: 'Properties',
    icon: ArrowUpRight,
    path: '/properties',
    panelWidth: 300,
    items: [
      { name: 'Current Listings', path: '/properties', icon: ArrowUpRight },
      { name: 'Recent Sales', path: '/recent-sales', icon: ArrowUpRight },
    ],
  },
  {
    name: 'Company',
    icon: ArrowUpRight,
    path: '/team',
    panelWidth: 420,
    items: [
      { name: 'Our Team', path: '/team', icon: ArrowUpRight },
      { name: 'About Marcus & Millichap', path: '/about', icon: ArrowUpRight },
    ]
  },
];

export function Navbar() {
  const [isOpen, setIsOpen] = React.useState(false);
  const [openMenuSection, setOpenMenuSection] = React.useState<string | null>(null);
  const [pathname, setPathname] = React.useState('');
  const [activeCategory, setActiveCategory] = React.useState<string | null>(null);
  const [megaMenuLeft, setMegaMenuLeft] = React.useState(20);
  const [megaMenuTop, setMegaMenuTop] = React.useState(104);
  const [megaMenuWidth, setMegaMenuWidth] = React.useState(800);
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const activeTriggerRef = React.useRef<HTMLElement | null>(null);

  const syncPathFromLocation = React.useCallback(() => {
    setPathname(window.location.pathname);
    setActiveCategory(null);
    setIsOpen(false);
  }, []);

  React.useEffect(() => {
    syncPathFromLocation();
    document.addEventListener('astro:page-load', syncPathFromLocation);
    return () => {
      document.removeEventListener('astro:page-load', syncPathFromLocation);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [syncPathFromLocation]);

  React.useEffect(() => {
    if (!activeCategory) return;
    const closeOnOutsidePointer = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('[data-site-header-mega-menu]') && !target?.closest('[data-site-header-nav-trigger]')) {
        setActiveCategory(null);
      }
    };
    document.addEventListener('mousedown', closeOnOutsidePointer);
    return () => document.removeEventListener('mousedown', closeOnOutsidePointer);
  }, [activeCategory]);

  const positionMegaMenuFromTrigger = React.useCallback((triggerEl: HTMLElement, categoryName?: string) => {
    const triggerRect = triggerEl.getBoundingClientRect();
    const marginPx = 20;
    const category = navCategories.find((c) => c.name === categoryName);
    const desiredWidth = category?.panelWidth ?? 460;
    const width = Math.min(desiredWidth, window.innerWidth - (marginPx * 2));
    const desiredLeft = triggerRect.left + (triggerRect.width / 2) - (width / 2);
    const minLeft = marginPx;
    const maxLeft = window.innerWidth - marginPx - width;
    const left = Math.min(Math.max(desiredLeft, minLeft), maxLeft);

    setMegaMenuWidth(width);
    setMegaMenuLeft(left);
    setMegaMenuTop(Math.round(triggerRect.bottom + 8));
  }, []);

  React.useEffect(() => {
    const repositionMegaMenu = () => {
      if (!activeCategory || !activeTriggerRef.current) return;
      positionMegaMenuFromTrigger(activeTriggerRef.current, activeCategory);
    };
    window.addEventListener('resize', repositionMegaMenu);
    window.addEventListener('scroll', repositionMegaMenu, true);
    return () => {
      window.removeEventListener('resize', repositionMegaMenu);
      window.removeEventListener('scroll', repositionMegaMenu, true);
    };
  }, [activeCategory, positionMegaMenuFromTrigger]);

  const handleMouseEnter = (name: string, triggerEl: HTMLElement) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    activeTriggerRef.current = triggerEl;
    positionMegaMenuFromTrigger(triggerEl, name);
    setActiveCategory(name);
  };

  const keepMenuOpen = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setActiveCategory(null);
    }, 300);
  };

  const closeMegaMenu = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setActiveCategory(null);
  };

  const toggleMegaMenu = (name: string, triggerEl: HTMLElement) => {
    if (activeCategory === name) {
      closeMegaMenu();
      return;
    }
    handleMouseEnter(name, triggerEl);
  };

  const activeMegaMenuCategory = navCategories.find((cat) => cat.name === activeCategory);

  const megaMenuPortal =
    activeMegaMenuCategory && activeMegaMenuCategory.items.length > 0
      ? createPortal(
          <div
            data-site-header-mega-menu
            style={{
              left: `${megaMenuLeft}px`,
              top: `${megaMenuTop}px`,
              width: `${megaMenuWidth}px`,
            }}
            className="site-header-mega-menu-anchor fixed z-[60] pt-2 -mt-2 pointer-events-auto"
            onMouseEnter={keepMenuOpen}
            onMouseLeave={handleMouseLeave}
          >
            <div className="site-header-mega-menu-panel w-full bg-card/98 backdrop-blur-3xl border border-white/10 shadow-2xl rounded-md overflow-hidden">
              <div className="site-header-mega-menu-panel-inner flex flex-col">
                <div className="site-header-mega-menu-grid p-8 flex flex-col gap-2">
                  {activeMegaMenuCategory.items.map((item) => (
                    <a
                      key={item.name}
                      href={item.path}
                      onClick={closeMegaMenu}
                      className="group/item flex items-center gap-4 py-3 px-3 -mx-3 rounded-md hover:bg-white/5 transition-colors"
                    >
                      <div className="shrink-0 text-primary group-hover/item:scale-110 transition-transform duration-500">
                        {item.icon && <item.icon size={18} />}
                      </div>
                      <span className="text-[14px] font-black uppercase tracking-widest text-foreground group-hover/item:text-primary transition-colors flex items-center gap-3 flex-1">
                        {item.name}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md border-b border-white/10" style={{ backgroundColor: 'rgba(0,40,85,0.82)' }}>
      <div className="site-header-inner w-full px-6 lg:px-[clamp(24px,5vw,72px)] h-20 flex items-center justify-between gap-4 min-w-0">
        <a href="/" className="site-header-brand-link relative flex min-w-0 shrink lg:shrink-0 items-center gap-3 max-md:gap-2 leading-none py-3">
          <img src="/favicon.svg" alt="" width={40} height={40} className="block md:hidden lg:block shrink-0 w-8 h-8 lg:w-10 lg:h-10 border border-white bg-[#002855]" />
          <span className="relative min-w-0">
          <span style={{ fontFamily: "'JetBrains Mono',monospace", color: 'rgba(235,242,250,0.7)' }} className="absolute bottom-full left-0 mb-[5px] max-md:static max-md:block max-md:mb-1 max-md:text-[8px] lg:static lg:block text-[9px] uppercase tracking-[0.26em] whitespace-nowrap">Marcus &amp; Millichap</span>
          <span style={{ color: '#ebf2fa' }} className="font-extrabold">
            <span className="md:hidden block whitespace-nowrap text-[11px] tracking-normal leading-[1.15]">DUONG INVESTMENT GROUP</span>
            <span className="hidden md:block text-[15px] tracking-[0.14em] leading-none">DUONG INVESTMENT GROUP</span>
          </span>
          </span>
        </a>

        <nav className="hidden lg:flex items-center gap-[clamp(18px,2.4vw,40px)] h-full">
          {navCategories.map((cat) => (
            cat.items.length === 0 && cat.path ? (
              <a
                key={cat.name}
                href={cat.path}
                style={pathname.startsWith(cat.path) ? { color: '#f0c040' } : { color: 'rgba(235,242,250,0.7)', transition: 'color .2s ease' }}
                onMouseEnter={(e) => { if (!pathname.startsWith(cat.path)) e.currentTarget.style.color = '#f0c040'; }}
                onMouseLeave={(e) => { if (!pathname.startsWith(cat.path)) e.currentTarget.style.color = 'rgba(235,242,250,0.7)'; }}
                className="h-full flex items-center text-[14px] uppercase font-black tracking-widest gap-[5px]"
              >
                <span className="text-primary font-semibold">↗</span>
                {cat.name}
              </a>
            ) : (
            <div
              key={cat.name}
              data-site-header-nav-trigger
              className="h-full flex items-center group relative"
              onMouseEnter={(event) => handleMouseEnter(cat.name, event.currentTarget)}
              onMouseLeave={handleMouseLeave}
            >
              {cat.path ? (
                <a
                  href={cat.path}
                  aria-expanded={activeCategory === cat.name}
                  aria-haspopup="true"
                  style={activeCategory === cat.name ? undefined : { color: 'rgba(235,242,250,0.7)' }}
                  className={`text-[14px] uppercase font-black tracking-widest transition-colors flex items-center gap-[5px] ${
                    activeCategory === cat.name ? 'text-primary' : 'hover:text-primary'
                  }`}
                >
                  <span className="text-primary font-semibold">↗</span>
                  {cat.name}
                </a>
              ) : (
              <button
                type="button"
                aria-expanded={activeCategory === cat.name}
                aria-haspopup="true"
                onClick={(event) => toggleMegaMenu(cat.name, event.currentTarget.parentElement ?? event.currentTarget)}
                style={activeCategory === cat.name ? undefined : { color: 'rgba(235,242,250,0.7)' }}
                className={`text-[14px] uppercase font-black tracking-widest transition-colors flex items-center gap-[5px] ${
                  activeCategory === cat.name ? 'text-primary' : 'hover:text-primary'
                }`}
              >
                <span className="text-primary font-semibold">↗</span>
                {cat.name}
              </button>
              )}
            </div>
            )
          ))}

          <a
            href="/contact"
            className={`inline-flex items-center px-5 py-[11px] border text-[14px] uppercase font-black tracking-widest transition-colors ${
              pathname.startsWith('/contact')
                ? 'border-primary text-primary'
                : 'border-white/35 text-[#ebf2fa] hover:border-primary hover:text-primary'
            }`}
          >
            Contact
          </a>
        </nav>

        <div className="lg:hidden flex shrink-0 items-center gap-1 md:gap-3">
          <Button
            className="site-header-mobile-bov-button rounded-none bg-primary text-primary-foreground uppercase font-extrabold tracking-[0.08em] whitespace-nowrap px-4 py-3 h-auto hover:bg-primary/90 transition-colors shadow-2xl leading-none text-center shrink-0 text-[11px]"
            render={(props) => <a href="/contact" {...props}>Contact</a>}
          />
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger
              nativeButton={true}
              render={
                <Button variant="ghost" size="icon" aria-label="Open menu" className="text-foreground size-12 shrink-0" />
              }
            >
              <Menu className="w-8 h-8" />
            </SheetTrigger>
            <SheetContent side="right" className="bg-background/98 backdrop-blur-3xl border-l border-white/10 w-full sm:w-[450px] p-0 overflow-y-auto">
              <div className="px-8 pt-4 pb-6 flex flex-col">
                {navCategories.map((cat) => {
                  if (cat.items.length === 0 && cat.path) {
                    return (
                      <a
                        key={cat.name}
                        href={cat.path}
                        onClick={() => setIsOpen(false)}
                        className="flex items-center justify-start gap-3 py-4 text-primary hover:text-foreground transition-colors border-b border-white/10"
                      >
                        <ArrowUpRight size={16} className="shrink-0" />
                        <span className="text-[15px] uppercase font-black tracking-[0.2em]">{cat.name}</span>
                      </a>
                    );
                  }
                  const open = openMenuSection === cat.name;
                  return (
                    <div key={cat.name} className="border-b border-white/10">
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setOpenMenuSection(open ? null : cat.name)}
                        className="w-full flex items-center justify-start gap-3 py-4 text-primary"
                      >
                        <ArrowUpRight size={16} className={`shrink-0 transition-transform duration-300 ${open ? 'rotate-90' : ''}`} />
                        <span className="text-[15px] uppercase font-black tracking-[0.2em]">{cat.name}</span>
                      </button>
                      {open && (
                        <div className="flex flex-col pb-2 pl-7">
                          {cat.items.map((item) => (
                            <a
                              key={item.name}
                              href={item.path}
                              onClick={() => setIsOpen(false)}
                              className="flex items-center min-h-11 text-sm font-black uppercase tracking-tight text-foreground hover:text-primary transition-colors"
                            >
                              {item.name}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                <a
                  href="/contact"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-start gap-3 py-4 text-primary hover:text-foreground transition-colors border-b border-white/10"
                >
                  <ArrowUpRight size={16} className="shrink-0" />
                  <span className="text-[15px] uppercase font-black tracking-[0.2em]">Contact</span>
                </a>

                <div className="pt-6 flex flex-col gap-3">
                  <a
                    href="/contact?intent=valuation"
                    onClick={() => setIsOpen(false)}
                    className="w-full h-14 flex items-center justify-center rounded-none uppercase font-extrabold text-[11px] tracking-[0.18em] bg-primary text-primary-foreground border-2 border-primary transition-colors hover:bg-transparent hover:text-primary"
                  >
                    Value My Property
                  </a>
                  <a
                    href="/contact"
                    onClick={() => setIsOpen(false)}
                    className="w-full h-14 flex items-center justify-center rounded-none uppercase font-extrabold text-[11px] tracking-[0.18em] bg-transparent text-foreground border-2 border-[rgba(235,242,250,0.3)] transition-colors hover:border-primary hover:text-primary"
                  >
                    Join Buyer List
                  </a>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      {megaMenuPortal}
    </header>
  );
}

export function Footer() {
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const whatWeDo = [
    { name: 'Multi-Tenant Sales', href: '/services/retail-investment-sales' },
    { name: 'Single-Tenant NNN', href: '/services/stnl-sales' },
    { name: 'Industrial Sales', href: '/services/industrial-investment-sales' },
    { name: '1031 Exchange', href: '/services/1031-exchange-buyer-services' },
    { name: 'Contact', href: '/contact' },
  ];
  const propertiesLinks = [
    { name: 'Current Listings', href: '/properties' },
    { name: 'Recent Sales', href: '/recent-sales' },
  ];
  const companyLinks = [
    { name: 'Our Team', href: '/team' },
    { name: 'About M&M', href: '/about' },
    { name: 'FAQ', href: '/faq' },
  ];

  return (
    <footer style={{ background: '#001c3f', color: '#ebf2fa' }} className="border-t border-white/10">
      <div style={{ maxWidth: '1320px', margin: '0 auto', padding: '0 clamp(24px, 5vw, 72px)' }}>
        <div className="site-footer-grid" style={{ display: 'grid', gap: 'clamp(12px, 2.5vw, 44px)', padding: 'clamp(14px, 2.6vw, 40px) 0' }}>
          <div className="site-footer-brand" style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}>
            <a href="/" style={{ display: 'flex', flexDirection: 'column', gap: '4px', lineHeight: 1, textDecoration: 'none', color: 'inherit' }}>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: '9px', letterSpacing: '0.26em', textTransform: 'uppercase', color: 'rgba(235,242,250,0.7)' }}>Marcus &amp; Millichap</span>
              <span className="text-[11px] tracking-normal md:text-[15px] md:tracking-[0.14em]" style={{ fontWeight: 800, color: '#ebf2fa', whiteSpace: 'nowrap' }}>DUONG INVESTMENT GROUP</span>
            </a>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <a href="/contact" className="site-footer-cta" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 20px', background: '#f0c040', color: '#002855', fontWeight: 800, fontSize: '11px', letterSpacing: '0.18em', textTransform: 'uppercase', textDecoration: 'none', border: '2px solid #f0c040', transition: 'background-color .2s ease, color .2s ease' }} onPointerEnter={(e) => { if (e.pointerType !== 'mouse') return; e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#f0c040'; }} onMouseLeave={(e) => { e.currentTarget.style.background = '#f0c040'; e.currentTarget.style.color = '#002855'; }}>
                Contact
              </a>
              <a href="https://www.linkedin.com/in/ron-duong-37b6486" target="_blank" rel="noopener" aria-label="LinkedIn" className="site-footer-social" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '30px', height: '30px', border: '1px solid rgba(235,242,250,0.18)', color: 'rgba(235,242,250,0.7)', textDecoration: 'none', transition: 'border-color .2s ease, color .2s ease' }} onPointerEnter={(e) => { if (e.pointerType !== 'mouse') return; e.currentTarget.style.borderColor = '#f0c040'; e.currentTarget.style.color = '#f0c040'; }} onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(235,242,250,0.18)'; e.currentTarget.style.color = 'rgba(235,242,250,0.7)'; }}>
                <Linkedin size={16} />
              </a>
            </div>
          </div>
          <div className="site-footer-secondary" style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(10px, 2vw, 22px)' }}>
            <div className="site-footer-properties">
              <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: '11px', letterSpacing: '0.26em', textTransform: 'uppercase', color: '#f0c040', marginBottom: '6px' }}>Properties</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {propertiesLinks.map((item) => (
                  <div key={item.name} style={{ fontSize: '14px', lineHeight: 1.2 }}><a href={item.href} className="site-footer-link" style={{ color: 'rgba(235,242,250,0.7)', textDecoration: 'none', fontSize: '14px', lineHeight: 1.2, transition: 'color .2s ease' }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') e.currentTarget.style.color = '#f0c040'; }} onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(235,242,250,0.7)')}>{item.name}</a></div>
                ))}
              </div>
            </div>
            <div className="site-footer-company">
              <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: '11px', letterSpacing: '0.26em', textTransform: 'uppercase', color: '#f0c040', marginBottom: '6px' }}>Company</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {companyLinks.map((item) => (
                  <div key={item.name} style={{ fontSize: '14px', lineHeight: 1.2 }}><a href={item.href} className="site-footer-link" style={{ color: 'rgba(235,242,250,0.7)', textDecoration: 'none', fontSize: '14px', lineHeight: 1.2, transition: 'color .2s ease' }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') e.currentTarget.style.color = '#f0c040'; }} onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(235,242,250,0.7)')}>{item.name}</a></div>
                ))}
              </div>
            </div>
          </div>
          <div className="site-footer-whatwedo">
            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: '11px', letterSpacing: '0.26em', textTransform: 'uppercase', color: '#f0c040', marginBottom: '6px' }}>What We Do</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {whatWeDo.map((item) => (
                <div key={item.name} style={{ fontSize: '14px', lineHeight: 1.2 }}><a href={item.href} className="site-footer-link" style={{ color: 'rgba(235,242,250,0.7)', textDecoration: 'none', fontSize: '14px', lineHeight: 1.2, transition: 'color .2s ease' }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') e.currentTarget.style.color = '#f0c040'; }} onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(235,242,250,0.7)')}>{item.name}</a></div>
              ))}
            </div>
          </div>
        </div>

        <div className="site-footer-news-divider" style={{ height: '1px', background: 'rgba(235,242,250,0.14)' }} />

        <div className="site-footer-news" style={{ padding: 'clamp(12px, 1.4vw, 22px) 0', display: 'flex', alignItems: 'center', gap: 'clamp(12px, 2vw, 24px)', flexWrap: 'wrap' }}>
          <div style={{ flex: '0 0 auto', fontFamily: "'JetBrains Mono',monospace", fontSize: '11px', letterSpacing: '0.26em', textTransform: 'uppercase', color: '#f0c040' }}>Retail Wrap-Up</div>
          {!isMounted ? (
            <div className="site-footer-field" style={{ flex: '1 1 200px', minWidth: 0, maxWidth: '388px', height: '40px', background: 'rgba(0,40,85,0.4)', border: '1px solid rgba(235,242,250,0.14)', opacity: 0.5 }} />
          ) : (
            <FooterSignup />
          )}
        </div>

        <div style={{ height: '1px', background: 'rgba(235,242,250,0.14)' }} />

        <div style={{ padding: 'clamp(12px, 1.4vw, 20px) 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div className="dig-footer-legal-row" style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(235,242,250,0.6)' }}>
            <span>© 2026 Duong Investment Group</span>
            <div style={{ display: 'flex', gap: '14px', flexShrink: 0 }}>
              <a href="/legal" className="site-footer-legal-link" style={{ color: 'rgba(235,242,250,0.6)', textDecoration: 'none', fontSize: '11px', fontWeight: 700, transition: 'color .2s ease' }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') e.currentTarget.style.color = '#f0c040'; }} onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(235,242,250,0.6)')}>Privacy</a>
              <a href="/legal" className="site-footer-legal-link" style={{ color: 'rgba(235,242,250,0.6)', textDecoration: 'none', fontSize: '11px', fontWeight: 700, transition: 'color .2s ease' }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') e.currentTarget.style.color = '#f0c040'; }} onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(235,242,250,0.6)')}>Terms</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
