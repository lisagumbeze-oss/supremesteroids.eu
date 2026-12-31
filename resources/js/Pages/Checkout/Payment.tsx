import StorefrontLayout from '../../Layouts/StorefrontLayout';
import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import { CheckoutAlerts } from '@/components/checkout/CheckoutAlerts';
import { CheckoutProgress, type CheckoutStep } from '@/components/checkout/CheckoutProgress';
import { CryptoDiscountBanner } from '@/components/checkout/CryptoDiscountBanner';
import { OrderSummary } from '@/components/checkout/OrderSummary';
import { PaymentInstructions } from '@/components/checkout/PaymentInstructions';
import { PaymentSummary } from '@/components/checkout/PaymentSummary';
import { Button } from '@/components/ui/Button';
import { isValidCryptoCoin, useCryptoPreference, type CryptoCoinCode } from '@/lib/cryptoPreference';
import { useI18n } from '@/lib/i18n';
import type { CartPayload, CheckoutPreview, ShippingMethod } from '@/types';

type PaymentMethod = { code: string; name: string; description?: string };

export default function CheckoutPayment({
  paymentMethods = [],
  payment_method_notice = null,
  paymentInstructions,
  selectedShippingMethod,
  checkoutPreview,
  checkout,
  cart,
  checkout_token,
  idempotency_key,
  checkout_step = 'payment',
  checkout_steps = [],
  warnings = [],
  affected_items = [],
  requires_acknowledgement = false,
}: {
  paymentMethods?: PaymentMethod[];
  payment_method_notice?: string | null;
  paymentInstructions?: {
    bank_transfer?: Record<string, string>;
    crypto?: { networks?: Array<{ code: string; label: string; address: string }>; reference_hint?: string };
  };
  selectedShippingMethod?: ShippingMethod;
  checkoutPreview?: CheckoutPreview;
  checkout?: {
    items?: Array<{ product_name?: string; variant_name?: string | null; quantity: number; unit_price?: string; line_total: string; image_url?: string | null }>;
    shipping_destination?: { full_name?: string; address_line_1?: string; city?: string; postal_code?: string; country_code?: string };
    payment_method?: string | null;
    crypto_network?: string | null;
    shipping_method?: ShippingMethod;
  } | null;
  cart?: CartPayload;
  checkout_token?: string;
  idempotency_key?: string;
  checkout_step?: string;
  checkout_steps?: CheckoutStep[];
  warnings?: string[];
  affected_items?: Array<{ name: string; quantity?: number }>;
  requires_acknowledgement?: boolean;
}) {
  const { t } = useI18n();
  const page = usePage<{ errors: Record<string, string> }>();
  const errors = page.props.errors ?? {};
  const initialMethod = paymentMethods.some((item) => item.code === checkout?.payment_method)
    ? (checkout?.payment_method ?? '')
    : (paymentMethods[0]?.code ?? '');
  const [method, setMethod] = useState(initialMethod);
  const [submitting, setSubmitting] = useState(false);
  const [updatingMethod, setUpdatingMethod] = useState(false);

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      setSubmitting(false);
    }
  }, [errors]);

  useEffect(() => {
    if (method && paymentMethods.some((item) => item.code === method)) {
      return;
    }
    const fallback = paymentMethods[0]?.code ?? '';
    if (fallback) {
      setMethod(fallback);
    }
  }, [method, paymentMethods]);

  const idempotencyKey = useMemo(() => idempotency_key || crypto.randomUUID(), [idempotency_key]);
  const [preferredCoin, setPreferredCoin] = useCryptoPreference();
  const serverCoin = isValidCryptoCoin(checkout?.crypto_network) ? checkout?.crypto_network : null;
  const [selectedCoin, setSelectedCoin] = useState<CryptoCoinCode | null>(
    () => serverCoin ?? preferredCoin ?? null,
  );
  const hasBankTransfer = paymentMethods.some((item) => item.code === 'BANK_TRANSFER');
  const activeBannerCoin: CryptoCoinCode | null =
    method === 'CRYPTOCURRENCY'
      ? (selectedCoin ?? 'BTC')
      : null;

  useEffect(() => {
    if (serverCoin) {
      setSelectedCoin(serverCoin);
      setPreferredCoin(serverCoin, { syncServer: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverCoin]);

  const items = checkout?.items ?? cart?.items ?? [];
  const address = checkout?.shipping_destination;
  const shipping = checkout?.shipping_method ?? selectedShippingMethod;
  const selectedMethod = paymentMethods.find((item) => item.code === method);
  const subtotalNum = Number(checkoutPreview?.items_subtotal ?? cart?.totals?.subtotal_amount ?? 0);
  const shippingNum = Number(checkoutPreview?.shipping ?? shipping?.rate ?? 0);
  const cryptoSavings = Math.round(subtotalNum * 0.2 * 100) / 100;
  const totals = {
    subtotal: checkoutPreview?.items_subtotal,
    volume_discount: checkoutPreview?.volume_discount,
    discount: checkoutPreview?.discount,
    discount_label: checkoutPreview?.discount_label ?? (method === 'CRYPTOCURRENCY' ? 'Crypto discount (20%)' : null),
    shipping: checkoutPreview?.shipping,
    tax: checkoutPreview?.tax,
    grand_total: checkoutPreview?.grand_total ?? '0.00',
    currency: checkoutPreview?.currency ?? 'EUR',
  };

  const handleSelectBannerCoin = (coin: CryptoCoinCode | null) => {
    if (coin === null) {
      if (!hasBankTransfer) {
        return;
      }
      setSelectedCoin(null);
      setPreferredCoin(null, { syncServer: false });
      setMethod('BANK_TRANSFER');
      setUpdatingMethod(true);
      router.post(
        '/checkout/payment',
        { payment_method: 'BANK_TRANSFER' },
        { preserveScroll: true, onFinish: () => setUpdatingMethod(false) },
      );
      return;
    }

    setSelectedCoin(coin);
    setPreferredCoin(coin, { syncServer: method === 'CRYPTOCURRENCY' });
    if (method !== 'CRYPTOCURRENCY') {
      setMethod('CRYPTOCURRENCY');
      setUpdatingMethod(true);
      router.post(
        '/checkout/payment',
        { payment_method: 'CRYPTOCURRENCY', crypto_network: coin },
        { preserveScroll: true, onFinish: () => setUpdatingMethod(false) },
      );
    }
  };

  return (
    <StorefrontLayout chrome="checkout" seo={{ title: t('checkout.paymentTitle'), description: 'Review and place your order.', robots: 'noindex,nofollow' }}>
      <CheckoutProgress current={checkout_step} steps={checkout_steps} />
      <h1 className="text-3xl font-semibold text-slate-900">{t('checkout.paymentTitle')}</h1>
      <CheckoutAlerts warnings={warnings} errors={errors} affectedItems={affected_items} requiresAcknowledgement={requires_acknowledgement} />

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">{t('checkout.review')}</h2>
            <div className="mt-4 grid gap-4 text-sm text-slate-600 md:grid-cols-2">
              <div>
                <h3 className="font-semibold text-slate-900">{t('checkout.deliveryTitle')}</h3>
                <p className="mt-2">{shipping?.name}</p>
                {address ? (
                  <p className="mt-2 text-slate-500">
                    {address.full_name}, {address.address_line_1}, {address.city} {address.postal_code}
                  </p>
                ) : null}
                <Link href="/checkout/delivery" className="mt-2 inline-block text-blue-600">
                  {t('checkout.changeDelivery')}
                </Link>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">{t('checkout.paymentMethod')}</h3>
                <p className="mt-2">{selectedMethod?.name ?? 'Choose a method'}</p>
              </div>
            </div>
          </section>

          <fieldset>
            <legend className="text-lg font-semibold text-slate-900">{t('checkout.howToPay')}</legend>
            {payment_method_notice ? (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {payment_method_notice}
              </p>
            ) : null}
            <div className="mt-4 space-y-3">
              {paymentMethods.map((option) => (
                <label
                  key={option.code}
                  className={`block cursor-pointer rounded-2xl border p-4 ${method === option.code ? 'border-blue-500 bg-blue-600/5' : 'border-slate-200'}`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    className="mr-3"
                    checked={method === option.code}
                    onChange={() => {
                      const nextMethod = option.code;
                      setMethod(nextMethod);
                      const nextCoin =
                        nextMethod === 'CRYPTOCURRENCY'
                          ? (selectedCoin ?? preferredCoin ?? 'BTC')
                          : null;
                      setSelectedCoin(nextCoin);
                      if (nextMethod === 'BANK_TRANSFER') {
                        setPreferredCoin(null, { syncServer: false });
                      } else if (nextCoin) {
                        setPreferredCoin(nextCoin, { syncServer: false });
                      }
                      setUpdatingMethod(true);
                      router.post(
                        '/checkout/payment',
                        {
                          payment_method: nextMethod,
                          ...(nextCoin ? { crypto_network: nextCoin } : {}),
                        },
                        {
                          preserveScroll: true,
                          onFinish: () => setUpdatingMethod(false),
                        },
                      );
                    }}
                  />
                  <span className="font-semibold text-slate-900">{option.name}</span>
                  {option.code === 'CRYPTOCURRENCY' && cryptoSavings > 0 ? (
                    <span className="ml-2 text-xs font-semibold text-emerald-700">
                      Save €{cryptoSavings.toFixed(2)} (20% off)
                    </span>
                  ) : null}
                  {option.description ? <span className="mt-1 block text-sm text-slate-500">{option.description}</span> : null}
                </label>
              ))}
            </div>
          </fieldset>

          <CryptoDiscountBanner
            subtotal={subtotalNum}
            shipping={shippingNum}
            currency={totals.currency}
            selectedCoin={activeBannerCoin}
            onSelectCoin={handleSelectBannerCoin}
            allowReset={hasBankTransfer}
            disabled={updatingMethod || submitting}
          />

          <p className="text-xs">
            <a
              href="/how-to-pay-with-crypto"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand hover:underline"
            >
              {t('checkout.howToPayCryptoLink')}
            </a>
          </p>

          <PaymentInstructions
            method={method}
            bank={paymentInstructions?.bank_transfer}
            crypto={paymentInstructions?.crypto}
            selectedNetwork={activeBannerCoin}
          />
          <p className="text-sm text-slate-500">{t('checkout.paymentRefNote')}</p>
        </div>

        <aside className="lg:sticky lg:top-6 space-y-4">
          <OrderSummary items={items} totals={totals} />
          <PaymentSummary
            method={selectedMethod?.name}
            amountDue={totals.grand_total}
            currency={totals.currency}
            status="PENDING"
            statusLabel="Payment pending verification"
          />
          <Button
            type="button"
            variant="gold"
            className="w-full"
            isLoading={submitting || updatingMethod}
            disabled={submitting || updatingMethod || !method}
            onClick={() => {
              if (submitting) {
                return;
              }
              setSubmitting(true);
              const safetyTimer = window.setTimeout(() => setSubmitting(false), 10000);
              router.post(
                '/checkout',
                {
                  checkout_token,
                  payment_method: method,
                  idempotency_key: idempotencyKey,
                },
                {
                  onError: () => {
                    window.clearTimeout(safetyTimer);
                    setSubmitting(false);
                  },
                  onSuccess: () => {
                    window.clearTimeout(safetyTimer);
                    setSubmitting(false);
                  },
                  onFinish: () => {
                    window.clearTimeout(safetyTimer);
                    setSubmitting(false);
                  },
                },
              );
            }}
          >
            {t('checkout.placeOrder')}
          </Button>
        </aside>
      </div>
    </StorefrontLayout>
  );
}
