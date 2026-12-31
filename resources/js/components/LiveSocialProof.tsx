import { Link, usePage } from '@inertiajs/react';
import { CheckCircle2, Sparkles, Star, Truck, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { readCompareIds } from '@/lib/compare';

interface SocialProofItem {
  id: string;
  type: 'purchase' | 'rating' | 'new_arrival' | 'low_stock' | 'shipping';
  productId: string;
  productName: string;
  productImage: string | null;
  productUrl: string;
  productKind: 'retail' | 'wholesale' | 'promo';
  locationLabel: string;
  timeBucket: string;
  promoName?: string;
}

interface SocialProofPayload {
  enabled: boolean;
  mode?: 'purchases' | 'truthful_fallback';
  config?: {
    displaySeconds?: number;
    startDelaySeconds?: number;
    intervalSeconds?: number;
    maxPerSession?: number;
    excludePages?: string[];
  };
  items: SocialProofItem[];
}

const SESSION_DISABLED_KEY = 'ss_social_proof_disabled';
const SESSION_SHOWN_KEY = 'ss_social_proof_shown';

let cachedPayload: { fetchedAt: number; data: SocialProofPayload } | null = null;

function readSessionFlag(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionFlag(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

function readShownIds(): string[] {
  const raw = readSessionFlag(SESSION_SHOWN_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function trackSocialProofEvent(name: string, detail: Record<string, string>): void {
  try {
    window.dispatchEvent(new CustomEvent('ss:analytics', { detail: { event: name, ...detail } }));
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === 'function') {
      w.gtag('event', name, detail);
    }
  } catch {
    // Non-blocking analytics
  }
}

function buildCopy(item: SocialProofItem): { headline: string; subline: string; ariaLabel: string } {
  if (item.type === 'purchase') {
    const headline =
      item.productKind === 'wholesale'
        ? `A buyer in ${item.locationLabel} placed a bulk order for ${item.productName}`
        : item.productKind === 'promo' && item.promoName
          ? `Someone in ${item.locationLabel} bought ${item.productName} (${item.promoName})`
          : `Someone in ${item.locationLabel} bought ${item.productName}`;
    const subline = `${item.timeBucket} · Verified purchase`;
    return { headline, subline, ariaLabel: `${headline}, ${item.timeBucket}. View product` };
  }

  if (item.type === 'rating') {
    const headline = `${item.productName}`;
    const subline = `${item.timeBucket} · ${item.locationLabel}`;
    return { headline, subline, ariaLabel: `${item.productName}, ${item.timeBucket}. View product` };
  }

  if (item.type === 'low_stock') {
    const headline = `${item.productName}`;
    const subline = `${item.timeBucket} · ${item.locationLabel}`;
    return { headline, subline, ariaLabel: `${item.productName}, ${item.timeBucket}. View product` };
  }

  if (item.type === 'shipping') {
    return {
      headline: item.productName,
      subline: item.timeBucket,
      ariaLabel: `${item.productName}. View delivery information`,
    };
  }

  return {
    headline: `In stock: ${item.productName}`,
    subline: item.timeBucket,
    ariaLabel: `In stock: ${item.productName}, ${item.timeBucket}. View product`,
  };
}

function appendUtm(url: string, type: SocialProofItem['type']): string {
  const sep = url.includes('?') ? '&' : '?';
  const campaign = type === 'purchase' ? 'recent_purchase' : `social_proof_${type}`;
  return `${url}${sep}utm_source=site&utm_medium=social_proof&utm_campaign=${campaign}`;
}

export function LiveSocialProof() {
  const { url } = usePage();
  const currentPath = (url || '/').split('?')[0];

  const [payload, setPayload] = useState<SocialProofPayload | null>(() =>
    cachedPayload && Date.now() - cachedPayload.fetchedAt < 300_000 ? cachedPayload.data : null,
  );
  const [activeItem, setActiveItem] = useState<SocialProofItem | null>(null);
  const [visible, setVisible] = useState(false);
  const [disabledForSession, setDisabledForSession] = useState(() => readSessionFlag(SESSION_DISABLED_KEY) === '1');
  const [compareOpen, setCompareOpen] = useState(false);

  const pausedRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const remainingHideMsRef = useRef<number>(4000);
  const hideStartedAtRef = useRef<number>(0);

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

  // Fetch once after browser is idle (never blocks first paint or LCP)
  useEffect(() => {
    if (disabledForSession || payload) return;

    let cancelled = false;
    const load = () => {
      if (cancelled) return;
      if (cachedPayload && Date.now() - cachedPayload.fetchedAt < 300_000) {
        setPayload(cachedPayload.data);
        return;
      }
      void fetch('/api/social-proof', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: SocialProofPayload | null) => {
          if (cancelled || !data) return;
          cachedPayload = { fetchedAt: Date.now(), data };
          setPayload(data);
        })
        .catch(() => {
          // Fail silently
        });
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(load, { timeout: 3000 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(id);
      };
    }

    const t = window.setTimeout(load, 2200);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [disabledForSession, payload]);

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }, []);

  const dismissCurrent = useCallback(
    (reason: 'manual' | 'timeout' | 'session_off') => {
      clearTimers();
      setVisible(false);
      if (activeItem && reason !== 'timeout') {
        trackSocialProofEvent('social_proof_dismiss', { type: activeItem.type, reason });
      }
      if (reason === 'session_off') {
        writeSessionFlag(SESSION_DISABLED_KEY, '1');
        setDisabledForSession(true);
        setActiveItem(null);
      }
    },
    [activeItem, clearTimers],
  );

  // Esc key dismisses active toast
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissCurrent('manual');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, dismissCurrent]);

  // Rotation loop
  useEffect(() => {
    clearTimers();
    setVisible(false);

    if (disabledForSession || !payload?.enabled || !payload.items?.length) {
      return;
    }

    const excludePages = payload.config?.excludePages ?? [];
    const isExcludedPage = excludePages.some((prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`));
    if (isExcludedPage) {
      setActiveItem(null);
      return;
    }

    const displayMs = Math.max(3, payload.config?.displaySeconds ?? 4) * 1000;
    const startDelayMs = Math.max(5, payload.config?.startDelaySeconds ?? 9) * 1000;
    const intervalMs = Math.max(15, payload.config?.intervalSeconds ?? 30) * 1000;
    const maxPerSession = Math.max(1, payload.config?.maxPerSession ?? 4);

    let cancelled = false;

    const scheduleNext = (delayMs: number) => {
      if (cancelled) return;
      nextTimerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        if (document.hidden) {
          scheduleNext(5000);
          return;
        }
        const shown = readShownIds();
        if (shown.length >= maxPerSession) return;

        const shownSet = new Set(shown);
        const nextItem = payload.items.find(
          (item) => !shownSet.has(item.productId) && item.productUrl !== currentPath,
        );
        if (!nextItem) return;

        shown.push(nextItem.productId);
        writeSessionFlag(SESSION_SHOWN_KEY, JSON.stringify(shown));

        setActiveItem(nextItem);
        setVisible(true);
        trackSocialProofEvent('social_proof_view', {
          type: nextItem.type,
          product_kind: nextItem.productKind,
        });

        remainingHideMsRef.current = displayMs;
        hideStartedAtRef.current = Date.now();
        hideTimerRef.current = window.setTimeout(() => {
          if (cancelled) return;
          setVisible(false);
          if (shown.length < maxPerSession) {
            scheduleNext(intervalMs);
          }
        }, displayMs);
      }, delayMs);
    };

    const shownCount = readShownIds().length;
    if (shownCount < maxPerSession) {
      scheduleNext(startDelayMs);
    }

    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [currentPath, disabledForSession, payload, clearTimers]);

  const handlePause = () => {
    if (!visible || pausedRef.current) return;
    pausedRef.current = true;
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
      const elapsed = Date.now() - hideStartedAtRef.current;
      remainingHideMsRef.current = Math.max(800, remainingHideMsRef.current - elapsed);
    }
  };

  const handleResume = () => {
    if (!visible || !pausedRef.current) return;
    pausedRef.current = false;
    hideStartedAtRef.current = Date.now();
    const intervalMs = Math.max(15, payload?.config?.intervalSeconds ?? 30) * 1000;
    const maxPerSession = Math.max(1, payload?.config?.maxPerSession ?? 4);

    hideTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      if (readShownIds().length < maxPerSession) {
        nextTimerRef.current = window.setTimeout(() => {
          // Triggered naturally on next navigation or cycle
        }, intervalMs);
      }
    }, remainingHideMsRef.current);
  };

  if (disabledForSession || !activeItem) {
    return null;
  }

  const copy = buildCopy(activeItem);
  const href = appendUtm(activeItem.productUrl, activeItem.type);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
      className={`fixed z-30 transition-[opacity,transform] duration-200 ease-out print:hidden ${
        visible ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
      } inset-x-3 mx-auto max-w-[340px] sm:inset-x-auto sm:left-20 sm:mx-0 ${
        compareOpen
          ? 'bottom-[calc(15.5rem+env(safe-area-inset-bottom))] sm:bottom-[calc(6.5rem+env(safe-area-inset-bottom))] lg:bottom-24'
          : 'bottom-[calc(13.5rem+env(safe-area-inset-bottom))] sm:bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-5'
      }`}
    >
      <div className="relative flex items-center gap-3 rounded-xl border border-slate-200 bg-white/95 p-2.5 pr-9 shadow-lg shadow-slate-900/10 backdrop-blur-sm">
        <Link
          href={href}
          aria-label={copy.ariaLabel}
          onClick={() =>
            trackSocialProofEvent('social_proof_click', {
              type: activeItem.type,
              product_id: activeItem.productId,
            })
          }
          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
            {activeItem.productImage ? (
              <img
                src={activeItem.productImage}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain p-1"
              />
            ) : activeItem.type === 'shipping' ? (
              <Truck className="h-5 w-5 text-brand" aria-hidden="true" />
            ) : activeItem.type === 'rating' ? (
              <Star className="h-5 w-5 text-amber-500" aria-hidden="true" />
            ) : (
              <Sparkles className="h-5 w-5 text-brand" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900">{copy.headline}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
              {activeItem.type === 'purchase' || activeItem.type === 'rating' ? (
                <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : null}
              <span className="truncate">{copy.subline}</span>
            </p>
          </div>
        </Link>

        <div className="absolute right-1.5 top-1.5 flex flex-col items-center gap-0.5">
          <button
            type="button"
            onClick={() => dismissCurrent('manual')}
            aria-label="Dismiss notification"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => dismissCurrent('session_off')}
            className="rounded px-1 text-[9px] font-medium text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            title="Hide notifications for this session"
          >
            Mute
          </button>
        </div>
      </div>
    </div>
  );
}
