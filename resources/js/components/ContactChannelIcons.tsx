import { usePage } from '@inertiajs/react';
import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { readCompareIds } from '@/lib/compare';

interface ContactChannelsShared {
  enabled?: boolean;
  whatsapp?: boolean;
  telegram?: boolean;
}

function trackContactClick(channel: 'whatsapp' | 'telegram', location: string, productId?: string) {
  try {
    const detail = { event: 'contact_click', channel, location, product_id: productId ?? '' };
    window.dispatchEvent(new CustomEvent('ss:analytics', { detail }));
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === 'function') {
      w.gtag('event', 'contact_click', { channel, location, product_id: productId });
    }
  } catch {
    // Non-blocking
  }
}

function buildRedirectUrl(
  channel: 'whatsapp' | 'telegram',
  opts: { productId?: string; quantity?: number; context?: string; pagePath?: string },
): string {
  const params = new URLSearchParams();
  if (opts.productId) params.set('p', opts.productId);
  if (opts.quantity && opts.quantity > 1) params.set('q', String(opts.quantity));
  if (opts.context) params.set('ctx', opts.context);
  if (opts.pagePath && !opts.productId) params.set('page', opts.pagePath);
  const qs = params.toString();
  return `/contact/${channel}${qs ? `?${qs}` : ''}`;
}

/**
 * Single shared SVG sprite mounted once per page (zero duplicate inline SVGs).
 */
export function ContactIconsSprite() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" style={{ display: 'none' }} aria-hidden="true">
      <symbol id="ss-icon-whatsapp" viewBox="0 0 24 24">
        <path
          fill="currentColor"
          d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.85 9.85 0 0 1-1.52-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.89-9.88 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z"
        />
      </symbol>
      <symbol id="ss-icon-telegram" viewBox="0 0 24 24">
        <path
          fill="currentColor"
          d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0h-.056Zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635Z"
        />
      </symbol>
    </svg>
  );
}

/**
 * Icon-only WhatsApp + Telegram contact buttons (zero number/username in DOM).
 */
export function ContactChannelButtons({
  productId,
  productName,
  quantity,
  context,
  location,
  size = 'md',
  className = '',
}: {
  productId?: string;
  productName?: string;
  quantity?: number;
  context?: 'product' | 'cart' | 'wholesale' | 'general';
  location: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const page = usePage<{ contact_channels?: ContactChannelsShared }>();
  const channels = page.props.contact_channels;
  if (channels?.enabled === false) return null;

  const showWa = channels?.whatsapp !== false;
  const showTg = channels?.telegram !== false;
  if (!showWa && !showTg) return null;

  const pagePath = (page.url || '/').split('?')[0];
  const waHref = buildRedirectUrl('whatsapp', { productId, quantity, context, pagePath });
  const tgHref = buildRedirectUrl('telegram', { productId, quantity, context, pagePath });

  const waLabel = productName ? `Chat on WhatsApp about ${productName}` : 'Chat on WhatsApp';
  const tgLabel = productName ? `Message us on Telegram about ${productName}` : 'Message us on Telegram';

  const btnSize = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      {showWa ? (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={waLabel}
          title={waLabel}
          onClick={(e) => {
            e.stopPropagation();
            trackContactClick('whatsapp', location, productId);
          }}
          className={`motion-press inline-flex ${btnSize} items-center justify-center rounded-full bg-[#25D366] text-white shadow-xs transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#1ebe5d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2`}
        >
          <svg className={iconSize} aria-hidden="true">
            <use href="#ss-icon-whatsapp" />
          </svg>
        </a>
      ) : null}

      {showTg ? (
        <a
          href={tgHref}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={tgLabel}
          title={tgLabel}
          onClick={(e) => {
            e.stopPropagation();
            trackContactClick('telegram', location, productId);
          }}
          className={`motion-press inline-flex ${btnSize} items-center justify-center rounded-full bg-[#229ED9] text-white shadow-xs transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#1c8cc2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#229ED9] focus-visible:ring-offset-2`}
        >
          <svg className={iconSize} aria-hidden="true">
            <use href="#ss-icon-telegram" />
          </svg>
        </a>
      ) : null}
    </div>
  );
}

/**
 * Left-side floating dock: WhatsApp + Telegram + consolidated Back-to-Top button.
 * Uses IntersectionObserver sentinel (no scroll event listener).
 */
export function FloatingContactDock() {
  const page = usePage<{
    contact_channels?: ContactChannelsShared;
    product?: { id?: string; name?: string };
  }>();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  const channels = page.props.contact_channels;
  const showWa = channels?.enabled !== false && channels?.whatsapp !== false;
  const showTg = channels?.enabled !== false && channels?.telegram !== false;

  const currentPath = (page.url || '/').split('?')[0];
  const productId = page.props.product?.id;
  const productName = page.props.product?.name;
  const context = productId
    ? 'product'
    : currentPath.startsWith('/wholesale')
      ? 'wholesale'
      : currentPath.startsWith('/cart')
        ? 'cart'
        : 'general';

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const sentinel = document.querySelector<HTMLElement>('[data-backtotop-sentinel]');
    if (!sentinel) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setShowBackToTop(!entry.isIntersecting);
      },
      { threshold: 0 },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [page.url]);

  useEffect(() => {
    const sync = (event?: Event) => {
      const detail = event instanceof CustomEvent ? event.detail : null;
      const ids = Array.isArray(detail) ? detail : readCompareIds();
      setCompareOpen(ids.length > 0);
    };
    sync();
    window.addEventListener('ss:compare', sync);
    return () => window.removeEventListener('ss:compare', sync);
  }, []);

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    const main = document.getElementById('main-content');
    if (main instanceof HTMLElement) {
      if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
    }
  };

  const waHref = buildRedirectUrl('whatsapp', { productId, context, pagePath: currentPath });
  const tgHref = buildRedirectUrl('telegram', { productId, context, pagePath: currentPath });
  const waLabel = productName ? `Chat on WhatsApp about ${productName}` : 'Chat on WhatsApp';
  const tgLabel = productName ? `Message us on Telegram about ${productName}` : 'Message us on Telegram';

  return (
    <aside
      aria-label="Chat with us and back to top"
      className={`fixed left-3 z-40 flex flex-col items-center gap-2.5 print:hidden sm:left-4 ${
        compareOpen
          ? 'bottom-[calc(6.5rem+env(safe-area-inset-bottom))] lg:bottom-24'
          : 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-5'
      }`}
    >
      {showWa ? (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={waLabel}
          title={waLabel}
          onClick={() => trackContactClick('whatsapp', 'dock', productId)}
          className="motion-press flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-emerald-900/20 transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#1ebe5d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 sm:h-12 sm:w-12"
        >
          <svg className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true">
            <use href="#ss-icon-whatsapp" />
          </svg>
        </a>
      ) : null}

      {showTg ? (
        <a
          href={tgHref}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={tgLabel}
          title={tgLabel}
          onClick={() => trackContactClick('telegram', 'dock', productId)}
          className="motion-press flex h-11 w-11 items-center justify-center rounded-full bg-[#229ED9] text-white shadow-lg shadow-sky-900/20 transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#1c8cc2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#229ED9] focus-visible:ring-offset-2 sm:h-12 sm:w-12"
        >
          <svg className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true">
            <use href="#ss-icon-telegram" />
          </svg>
        </a>
      ) : null}

      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Back to top"
        aria-hidden={!showBackToTop}
        tabIndex={showBackToTop ? 0 : -1}
        data-visible={showBackToTop ? 'true' : 'false'}
        className="motion-fab motion-press flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg shadow-slate-900/15 hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:h-12 sm:w-12"
      >
        <ArrowUp className="h-5 w-5" aria-hidden="true" />
      </button>
    </aside>
  );
}
