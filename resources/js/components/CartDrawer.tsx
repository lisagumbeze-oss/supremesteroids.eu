import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CryptoDiscountBanner } from '@/components/checkout/CryptoDiscountBanner';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Portal } from '@/components/ui/Portal';
import { useCart } from '@/hooks/useCart';
import { bumpCartItemQuantity, checkoutWhenReady, clearCart, isCartSyncing, publishCart, removeCartItem, subscribeCartSync } from '@/lib/cartApi';
import { calculateCryptoDiscount, getCryptoCoinMeta, useCryptoPreference } from '@/lib/cryptoPreference';
import { jsonFetch } from '@/lib/http';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { getNextTier } from '@/lib/wholesalePricing';
import type { CartPayload } from '@/types';

type CartDrawerProps = {
  isOpen: boolean;
  onClose: () => void;
};

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { t } = useI18n();
  const page = usePage<{ auth?: { user?: unknown }; cart?: { totals?: { items_count?: number } } }>();
  const cart = useCart();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(() => isCartSyncing());
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, true>>({});
  const [selectedCoin, setSelectedCoin] = useCryptoPreference();
  const serverItemsCount = page.props.cart?.totals?.items_count ?? 0;
  const canCheckout = (cart?.totals?.items_count ?? 0) > 0 || serverItemsCount > 0;

  useEffect(() => subscribeCartSync(setSyncing), []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if ((cart?.items?.length ?? 0) > 0) {
      return;
    }
    if ((cart?.totals?.items_count ?? 0) <= 0 && serverItemsCount <= 0) {
      return;
    }
    let cancelled = false;
    void jsonFetch<CartPayload>('/cart')
      .then((payload) => {
        if (!cancelled && payload) {
          publishCart(payload);
        }
      })
      .catch(() => {
        // Drawer still shows empty state; mutations will refill.
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, cart?.items?.length, cart?.totals?.items_count, serverItemsCount]);

  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const currency = cart?.totals?.currency ?? 'EUR';
  const eligibility = cart?.shipping_eligibility;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>('button, [href], input, select, textarea')?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panel) {
        return;
      }
      const items = Array.from(panel.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(
        (item) => !item.hasAttribute('disabled'),
      );
      if (items.length === 0) {
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = original;
      previousFocus.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const bumpQuantity = (id: string, delta: number) => {
    // Read live qty from cartApi override inside bumpCartItemQuantity so rapid
    // clicks do not all reuse the same React-rendered quantity.
    setPendingId(id);
    void bumpCartItemQuantity(id, delta, cart).finally(() => {
      setPendingId((current) => (current === id ? null : current));
    });
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-[60] overflow-hidden">
      <button
        type="button"
        className="motion-backdrop absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        aria-label="Close cart"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className="motion-drawer-panel fixed inset-y-0 right-0 flex max-w-full pl-4 sm:pl-10"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
      >
        <div className="flex w-screen max-w-md flex-col border-l border-slate-200 bg-slate-50 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-200 p-5">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-brand" aria-hidden="true" />
              <h2 id="cart-drawer-title" className="text-base font-bold uppercase tracking-wide text-slate-900">
                {t('cart.title')} ({cart?.totals?.items_count ?? 0})
              </h2>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900">
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </button>
          </div>

          {cart?.items?.some((item) => !item.is_eligible) ? (
            <Alert type="warning" className="m-4">
              Your basket has changed. We refreshed the latest availability and pricing.
            </Alert>
          ) : null}
          {eligibility ? (
            <div className="border-b border-slate-200 bg-white/60 p-4 text-xs">
              <div className="mb-1.5 flex items-center justify-between font-medium">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <Truck className="h-4 w-4 text-brand" aria-hidden="true" />
                  {eligibility.free_shipping_eligible ? (
                    <span className="font-semibold text-emerald-700">{t('cart.freeUnlocked')}</span>
                  ) : (
                    <span>
                      {t('cart.freeRemaining', {
                        amount: formatMoney(eligibility.remaining_to_threshold, eligibility.currency),
                      })}
                    </span>
                  )}
                </span>
                <span className="font-mono text-slate-500">{eligibility.progress_percent}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-transform duration-300 ease-out"
                  style={{ transform: `scaleX(${Math.min(100, Math.max(0, eligibility.progress_percent)) / 100})` }}
                />
              </div>
              {(() => {
                const nextBulk = getNextTier(cart?.totals?.items_count ?? 0);
                if (!nextBulk) return null;
                return (
                  <p className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                    <span>
                      Add <strong>{nextBulk.unitsAway}</strong> more {nextBulk.unitsAway === 1 ? 'unit' : 'units'} for{' '}
                      <strong className="text-brand">{nextBulk.tier.discountPercent}% bulk discount</strong>
                    </span>
                    <Link href="/wholesale" onClick={onClose} className="font-semibold text-brand hover:underline">
                      Bulk builder
                    </Link>
                  </p>
                );
              })()}
            </div>
          ) : null}

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {(cart?.items?.length ?? 0) === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-500">
                <ShoppingBag className="mb-3 h-12 w-12 text-slate-700" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-800">{t('cart.empty')}</p>
              </div>
            ) : (
              cart.items.map((item) => {
                const isOptimistic = String(item.id).startsWith('optimistic-');
                // Keep +/- usable while other lines sync; only block brand-new optimistic lines.
                const rowBusy = isOptimistic;

                return (
                <div key={item.id} className="flex gap-3.5 rounded-xl border border-slate-200 bg-white/50 p-3">
                  {item.image_url && !brokenImages[item.id] ? (
                    <img
                      src={item.image_url}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-lg object-contain bg-slate-50"
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenImages((prev) => ({ ...prev, [item.id]: true }))}
                    />
                  ) : (
                    <div className="h-16 w-16 shrink-0 rounded-lg bg-slate-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${item.product_slug}`} className="text-xs font-semibold text-slate-800 transition-colors hover:text-brand">
                      {item.product_name}
                    </Link>
                    {item.variant_name ? <p className="text-[10px] text-slate-500">{item.variant_name}</p> : null}
                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                      <p className="font-mono text-xs font-bold tabular-nums text-slate-900">
                        {formatMoney(item.line_total, currency)}
                      </p>
                      {item.discount_amount && Number(item.discount_amount) > 0 ? (
                        <span className="font-mono text-[10px] text-slate-400 line-through tabular-nums">
                          {formatMoney(item.subtotal, currency)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[10px] text-slate-500">
                      {formatMoney(item.discounted_unit_price ?? item.unit_price, currency)} {t('cart.each')}
                      {item.discount_label ? (
                        <span className="ml-1.5 font-semibold text-emerald-700">{item.discount_label}</span>
                      ) : null}
                    </p>
                    {item.next_tier && !item.discount_source ? (
                      <p className="mt-0.5 text-[10px] font-medium text-brand">
                        {t('cart.addMoreForTier', {
                          qty: item.next_tier.units_away,
                          pct: item.next_tier.discount_percent,
                        })}
                      </p>
                    ) : item.next_tier && item.discount_source === 'volume' ? (
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {t('cart.unlocksTier', {
                          qty: item.next_tier.units_away,
                          pct: item.next_tier.discount_percent,
                        })}
                      </p>
                    ) : null}
                    {!item.is_eligible ? <p className="text-[10px] text-rose-600">{t('cart.unavailable')}</p> : null}
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded border border-slate-200 bg-slate-50 text-xs">
                        <button
                          type="button"
                          className="px-2 py-0.5 text-slate-500"
                          disabled={rowBusy}
                          onClick={() => bumpQuantity(item.id, -1)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="px-2 py-0.5 font-mono text-slate-800">{item.quantity}</span>
                        <button
                          type="button"
                          className="px-2 py-0.5 text-slate-500"
                          disabled={rowBusy}
                          onClick={() => bumpQuantity(item.id, 1)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="p-1 text-slate-500 transition-colors hover:text-rose-400"
                        disabled={rowBusy}
                        onClick={() => {
                          setPendingId(item.id);
                          void removeCartItem(item.id, cart).finally(() => {
                            setPendingId((current) => (current === item.id ? null : current));
                          });
                        }}
                        aria-label={`${t('cart.remove')} ${item.product_name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>

          {(cart?.items?.length ?? 0) > 0 ? (() => {
            const subtotalNum = Number(cart.totals.subtotal_amount ?? 0);
            const qualifyingSubtotal = Math.max(
              Number((cart.totals as { base_subtotal_amount?: string | number }).base_subtotal_amount ?? 0),
              subtotalNum,
            );
            const belowMinimum = qualifyingSubtotal < 100;
            const activeCoin = getCryptoCoinMeta(selectedCoin);
            const { discountedSubtotal } = calculateCryptoDiscount(subtotalNum);
            return (
            <div className="space-y-3 border-t border-slate-200 bg-white/80 p-4">
              <CryptoDiscountBanner
                compact
                subtotal={subtotalNum}
                currency={currency}
                selectedCoin={selectedCoin}
                onSelectCoin={(coin) => setSelectedCoin(coin)}
              />
              {Number(cart.totals.discount_amount ?? 0) > 0 ? (
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                  <span>{cart.totals.discount_label || 'Volume / bundle savings'}</span>
                  <span className="font-mono tabular-nums">−{formatMoney(cart.totals.discount_amount, currency)}</span>
                </div>
              ) : null}
              {!activeCoin ? (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">{t('cart.subtotal')}</span>
                  <span className="font-mono text-lg font-bold tabular-nums text-slate-900">{formatMoney(cart.totals.subtotal_amount, currency)}</span>
                </div>
              ) : (
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-emerald-800">
                    {t('cart.totalWithCrypto', { coin: activeCoin.symbol })}
                  </span>
                  <span className="flex items-baseline gap-2">
                    <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                      {formatMoney(cart.totals.subtotal_amount, currency)}
                    </span>
                    <span className="font-mono text-lg font-bold tabular-nums text-emerald-700">
                      {formatMoney(discountedSubtotal, currency)}
                    </span>
                  </span>
                </div>
              )}
              {belowMinimum ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                  Minimum order is <strong>{formatMoney(100, currency)}</strong> — add{' '}
                  <strong className="font-mono">{formatMoney(Math.max(0, 100 - qualifyingSubtotal), currency)}</strong> more to checkout.
                </div>
              ) : null}
              {checkoutError ? (
                <Alert type="warning">{checkoutError}</Alert>
              ) : null}
              <button
                type="button"
                disabled={!canCheckout || belowMinimum || checkingOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 via-blue-500 to-blue-700 px-4 py-3 text-sm font-bold uppercase tracking-wide text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => {
                  if (checkingOut) {
                    return;
                  }
                  setCheckoutError(null);
                  setCheckingOut(true);
                  void checkoutWhenReady()
                    .then(() => {
                      onClose();
                      router.visit('/checkout');
                    })
                    .catch((error: unknown) => {
                      setCheckoutError(
                        error instanceof Error ? error.message : 'Basket could not be confirmed — try again.',
                      );
                    })
                    .finally(() => setCheckingOut(false));
                }}
              >
                {checkingOut
                  ? syncing
                    ? t('cart.updating')
                    : t('cart.preparing')
                  : t('cart.proceedCheckout')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link href="/shop" className="inline-flex w-full min-h-11 items-center justify-center text-sm text-slate-800 transition-colors hover:text-brand" onClick={onClose}>
                {t('cart.continueShopping')}
              </Link>
              <Button variant="ghost" className="w-full" disabled={pendingId !== null} onClick={() => void clearCart()}>
                {t('cart.clear')}
              </Button>
            </div>
            );
          })() : null}
        </div>
      </div>
    </div>
    </Portal>
  );
}
