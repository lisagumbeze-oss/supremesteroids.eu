import StorefrontLayout from '../../Layouts/StorefrontLayout';
import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { CryptoDiscountBanner } from '@/components/checkout/CryptoDiscountBanner';
import { ContactChannelButtons } from '@/components/ContactChannelIcons';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/hooks/useCart';
import { checkoutWhenReady, isCartSyncing, removeCartItem, subscribeCartSync } from '@/lib/cartApi';
import { calculateCryptoDiscount, getCryptoCoinMeta, useCryptoPreference } from '@/lib/cryptoPreference';
import { formatMoney } from '@/lib/money';
import type { CartPayload } from '@/types';

export default function CartIndex({ cart: initialCart }: { cart: CartPayload }) {
  const page = usePage<{ cart?: { totals?: { items_count?: number } } }>();
  const liveCart = useCart();
  // Prefer local/JSON cart only when it has line items (shared props are a count shell).
  const cart = (liveCart.items?.length ?? 0) > 0 ? liveCart : initialCart;
  const [pending, setPending] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(() => isCartSyncing());
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [selectedCoin, setSelectedCoin] = useCryptoPreference();
  const currency = cart.totals?.currency ?? 'EUR';
  const subtotalNum = Number(cart.totals?.subtotal_amount ?? 0);
  const qualifyingSubtotal = Math.max(
    Number((cart.totals as { base_subtotal_amount?: string | number } | undefined)?.base_subtotal_amount ?? 0),
    subtotalNum,
  );
  const belowMinimum = qualifyingSubtotal < 100;
  const activeCoin = getCryptoCoinMeta(selectedCoin);
  const { discountedSubtotal } = calculateCryptoDiscount(subtotalNum);
  const eligibility = cart.shipping_eligibility;
  const serverItemsCount = page.props.cart?.totals?.items_count ?? initialCart.totals?.items_count ?? 0;
  const canCheckout = (cart.totals?.items_count ?? 0) > 0 || serverItemsCount > 0;

  useEffect(() => subscribeCartSync(setSyncing), []);

  return (
    <StorefrontLayout seo={{ title: 'Cart', description: 'Review your Supreme Steroids EU basket.', robots: 'noindex,nofollow' }}>
      <h1 className="text-3xl font-semibold text-slate-900">Cart</h1>
      {checkoutError ? <p className="mt-3 text-sm text-rose-600">{checkoutError}</p> : null}
      {eligibility ? (
        <p className="mt-3 text-sm text-slate-500">
          {eligibility.free_shipping_eligible
            ? 'Free EU Standard Delivery is available on this basket.'
            : `${formatMoney(eligibility.remaining_to_threshold, eligibility.currency)} remaining to unlock free EU delivery.`}
        </p>
      ) : null}
      <div className="mt-8 space-y-4">
        {(cart.items ?? []).map((item) => (
          <div key={item.id} className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center">
            <div>
              <Link href={`/product/${item.product_slug}`} className="text-slate-900 hover:text-blue-600">
                {item.product_name}
              </Link>
              <p className="text-sm text-slate-500">
                {item.quantity} × {formatMoney(item.discounted_unit_price ?? item.unit_price, currency)}
                {item.discount_label ? (
                  <span className="ml-2 text-xs font-semibold text-emerald-700">{item.discount_label}</span>
                ) : null}
              </p>
              {!item.is_eligible ? <p className="text-xs text-rose-600">Unavailable</p> : null}
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="font-mono font-semibold tabular-nums text-blue-600">{formatMoney(item.line_total, currency)}</span>
                {item.discount_amount && Number(item.discount_amount) > 0 ? (
                  <span className="ml-2 font-mono text-xs text-slate-400 line-through tabular-nums">
                    {formatMoney(item.subtotal, currency)}
                  </span>
                ) : null}
              </div>
              <Button
                size="sm"
                variant="ghost"
                isLoading={pending === item.id}
                onClick={() => {
                  setPending(item.id);
                  void removeCartItem(item.id).finally(() => setPending(null));
                }}
              >
                Remove
              </Button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-8 max-w-xl space-y-4">
        <CryptoDiscountBanner
          subtotal={subtotalNum}
          currency={currency}
          selectedCoin={selectedCoin}
          onSelectCoin={(coin) => setSelectedCoin(coin)}
        />
        {Number(cart.totals?.discount_amount ?? 0) > 0 ? (
          <div className="flex items-center justify-between text-sm font-semibold text-emerald-700">
            <span>{cart.totals?.discount_label || 'Volume / bundle savings'}</span>
            <span className="font-mono tabular-nums">−{formatMoney(cart.totals?.discount_amount, currency)}</span>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between">
          <p className="text-lg font-semibold text-slate-900">
            {activeCoin ? `Estimated total with ${activeCoin.symbol}` : 'Subtotal'}
          </p>
          <p className="flex items-baseline gap-2.5">
            {activeCoin ? (
              <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                {formatMoney(cart.totals?.subtotal_amount, currency)}
              </span>
            ) : null}
            <span className={`font-mono text-xl font-bold tabular-nums ${activeCoin ? 'text-emerald-700' : 'text-slate-900'}`}>
              {formatMoney(activeCoin ? discountedSubtotal : cart.totals?.subtotal_amount, currency)}
            </span>
          </p>
        </div>
      </div>
      {qualifyingSubtotal > 0 && belowMinimum ? (
        <div className="mt-4 max-w-xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Minimum order amount is <strong>{formatMoney(100, currency)}</strong>. Please add{' '}
          <strong className="font-mono">{formatMoney(Math.max(0, 100 - qualifyingSubtotal), currency)}</strong> more to your basket to continue to checkout.
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button
          disabled={!canCheckout || belowMinimum || syncing || checkingOut || pending !== null}
          isLoading={syncing || checkingOut}
          onClick={() => {
            if (checkingOut || syncing) {
              return;
            }
            setCheckoutError(null);
            setCheckingOut(true);
            void checkoutWhenReady()
              .then(() => router.visit('/checkout'))
              .catch((error: unknown) => {
                setCheckoutError(
                  error instanceof Error ? error.message : 'Basket could not be confirmed — try again.',
                );
              })
              .finally(() => setCheckingOut(false));
          }}
        >
          {syncing || checkingOut ? 'Preparing checkout…' : 'Continue to checkout'}
        </Button>
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5">
          <span className="text-xs font-medium text-slate-600">Need help with your order?</span>
          <ContactChannelButtons context="cart" location="cart" size="sm" />
        </div>
      </div>
    </StorefrontLayout>
  );
}
