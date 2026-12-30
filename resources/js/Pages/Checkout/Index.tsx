import StorefrontLayout from '../../Layouts/StorefrontLayout';
import { router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import { CheckoutAlerts } from '@/components/checkout/CheckoutAlerts';
import { CheckoutProgress, type CheckoutStep } from '@/components/checkout/CheckoutProgress';
import { OrderSummary } from '@/components/checkout/OrderSummary';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { localizeCountryName, useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { CartPayload, CheckoutPreview } from '@/types';

type Address = {
  id: string;
  full_name: string;
  address_line_1: string;
  address_line_2?: string | null;
  city: string;
  postal_code: string;
  country_code: string;
  phone?: string | null;
};

type Country = { code: string; name: string };

function filled(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

export default function CheckoutIndex({
  cart,
  checkoutPreview,
  checkout,
  addresses = [],
  countries = [],
  checkout_step = 'details',
  checkout_steps = [],
  warnings = [],
  affected_items = [],
  requires_acknowledgement = false,
}: {
  cart?: CartPayload;
  checkoutPreview?: CheckoutPreview;
  checkout?: { items?: Array<{ product_name?: string; variant_name?: string | null; quantity: number; unit_price?: string; line_total: string; image_url?: string | null }>; totals?: Record<string, string> } | null;
  addresses?: Address[];
  countries?: Country[];
  checkout_step?: string;
  checkout_steps?: CheckoutStep[];
  warnings?: string[];
  affected_items?: Array<{ name: string; quantity?: number }>;
  requires_acknowledgement?: boolean;
}) {
  const { locale, shippingCountry, setShippingCountry, t } = useI18n();
  const page = usePage<{ errors: Record<string, string>; auth?: { user?: { name?: string; email?: string } | null } }>();
  const serverErrors = page.props.errors ?? {};
  const [mode, setMode] = useState<'saved' | 'new'>(addresses.length > 0 ? 'saved' : 'new');
  const [submitting, setSubmitting] = useState(false);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [countryEstimate, setCountryEstimate] = useState<{
    name: string;
    estimated_days: string;
    rate: string;
    is_free: boolean;
  } | null>(null);
  const selectedAddress = addresses[0];
  const destination = checkout && 'shipping_destination' in checkout ? (checkout as { shipping_destination?: Address }).shipping_destination : undefined;
  const form = useForm({
    email: page.props.auth?.user?.email ?? '',
    address_id: mode === 'saved' ? selectedAddress?.id ?? '' : '',
    save_address: false,
    social_proof_opt_out: false,
    shipping_destination: {
      full_name: destination?.full_name ?? selectedAddress?.full_name ?? page.props.auth?.user?.name ?? '',
      address_line_1: destination?.address_line_1 ?? selectedAddress?.address_line_1 ?? '',
      address_line_2: destination?.address_line_2 ?? selectedAddress?.address_line_2 ?? '',
      city: destination?.city ?? selectedAddress?.city ?? '',
      postal_code: destination?.postal_code ?? selectedAddress?.postal_code ?? '',
      country_code: destination?.country_code ?? checkoutPreview?.country_code ?? selectedAddress?.country_code ?? shippingCountry ?? 'DE',
      phone: destination?.phone ?? selectedAddress?.phone ?? '',
    },
  });

  const errors = useMemo(
    () => ({ ...serverErrors, ...clientErrors }),
    [serverErrors, clientErrors],
  );

  useEffect(() => {
    if (Object.keys(serverErrors).length > 0) {
      setSubmitting(false);
      requestAnimationFrame(() => {
        document.getElementById('checkout-details-alerts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [serverErrors]);

  const applyAddress = (address: Address) => {
    form.setData({
      ...form.data,
      address_id: address.id,
      shipping_destination: {
        full_name: address.full_name,
        address_line_1: address.address_line_1,
        address_line_2: address.address_line_2 ?? '',
        city: address.city,
        postal_code: address.postal_code,
        country_code: address.country_code,
        phone: address.phone ?? '',
      },
    });
  };

  const validateDetails = (): Record<string, string> => {
    const next: Record<string, string> = {};
    const dest = form.data.shipping_destination;
    const usingSaved = mode === 'saved' && filled(form.data.address_id);

    if (!page.props.auth?.user?.email && !filled(form.data.email)) {
      next.email = 'Please enter your email.';
    }

    if (!filled(dest.full_name)) {
      next['shipping_destination.full_name'] = 'Please enter the delivery name.';
    }

    if (!usingSaved) {
      if (!filled(dest.address_line_1)) {
        next['shipping_destination.address_line_1'] = 'Please enter the first line of the delivery address.';
      }
      if (!filled(dest.city)) {
        next['shipping_destination.city'] = 'Please enter the delivery city.';
      }
      if (!filled(dest.postal_code)) {
        next['shipping_destination.postal_code'] = 'Please enter the delivery postcode.';
      }
      if (!filled(dest.country_code)) {
        next['shipping_destination.country_code'] = 'Please choose a country.';
      }
      if (!filled(dest.phone)) {
        next['shipping_destination.phone'] = 'Please enter a phone number for delivery.';
      }
    } else if (!filled(dest.phone) && !filled(selectedAddress?.phone)) {
      // Saved address without a phone still needs a contact number.
      next['shipping_destination.phone'] = 'Please enter a phone number for delivery.';
    }

    return next;
  };

  const items = checkout?.items ?? cart?.items ?? [];
  const totals = {
    subtotal: checkoutPreview?.items_subtotal ?? cart?.totals?.subtotal_amount,
    volume_discount: checkoutPreview?.volume_discount ?? cart?.totals?.discount_amount,
    discount: checkoutPreview?.discount,
    discount_label: checkoutPreview?.discount_label ?? null,
    shipping: checkoutPreview?.shipping,
    tax: checkoutPreview?.tax ?? cart?.totals?.tax_amount,
    grand_total: checkoutPreview?.grand_total ?? cart?.totals?.grand_total_amount ?? '0.00',
    currency: checkoutPreview?.currency ?? cart?.totals?.currency ?? 'EUR',
  };

  const activeCountryCode = form.data.shipping_destination.country_code || shippingCountry || 'DE';
  const activeSubtotal = Number(checkoutPreview?.items_subtotal ?? cart?.totals?.subtotal_amount ?? 0);
  const activeCurrency = checkoutPreview?.currency ?? cart?.totals?.currency ?? 'EUR';

  useEffect(() => {
    let active = true;
    fetch(
      `/api/shipping-estimate?country=${encodeURIComponent(activeCountryCode)}&locale=${encodeURIComponent(locale)}&subtotal=${encodeURIComponent(String(activeSubtotal))}`,
      { headers: { Accept: 'application/json' } },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            methods?: Array<{ name: string; estimated_days?: string; rate_amount?: string; rate?: number | string; is_free?: boolean }>;
          } | null,
        ) => {
          if (!active || !payload?.methods?.length) return;
          const first = payload.methods[0];
          const isFree = Boolean(first.is_free) || Number(first.rate_amount ?? first.rate ?? 0) === 0;
          setCountryEstimate({
            name: first.name,
            estimated_days: first.estimated_days || 'Tracked',
            rate: String(first.rate_amount ?? first.rate ?? '0.00'),
            is_free: isFree,
          });
        },
      )
      .catch(() => {
        // Ignore estimate fetch errors
      });
    return () => {
      active = false;
    };
  }, [activeCountryCode, locale, activeSubtotal]);

  const showAddressFields = mode === 'new' || addresses.length === 0;

  return (
    <StorefrontLayout chrome="checkout" seo={{ title: t('checkout.detailsTitle'), description: 'Secure checkout details.', robots: 'noindex,nofollow' }}>
      <CheckoutProgress current={checkout_step} steps={checkout_steps} />
      <h1 className="text-3xl font-semibold text-slate-900">{t('checkout.detailsTitle')}</h1>
      <div id="checkout-details-alerts">
        <CheckoutAlerts warnings={warnings} errors={errors} affectedItems={affected_items} requiresAcknowledgement={requires_acknowledgement} />
      </div>

      <form
        className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (submitting) {
            return;
          }

          const nextErrors = validateDetails();
          if (Object.keys(nextErrors).length > 0) {
            setClientErrors(nextErrors);
            requestAnimationFrame(() => {
              const firstErrorKey = Object.keys(nextErrors)[0];
              const el = document.querySelector(`[name="${firstErrorKey}"], input[value=""]`) as HTMLElement | null;
              if (el && typeof el.focus === 'function') {
                el.focus();
              }
              document.getElementById('checkout-details-alerts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            return;
          }

          setClientErrors({});
          setSubmitting(true);
          const safetyTimer = window.setTimeout(() => {
            setSubmitting(false);
          }, 10000);

          router.post(
            '/checkout/details',
            {
              email: form.data.email,
              address_id: mode === 'saved' ? form.data.address_id || null : null,
              save_address: false,
              shipping_destination: form.data.shipping_destination,
            },
            {
              preserveScroll: false,
              onError: () => {
                window.clearTimeout(safetyTimer);
                setSubmitting(false);
                requestAnimationFrame(() => {
                  document.getElementById('checkout-details-alerts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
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
        <div className="grid gap-3">
          <Input
            label={t('checkout.fullName')}
            value={form.data.shipping_destination.full_name}
            error={errors['shipping_destination.full_name']}
            onChange={(event) => form.setData('shipping_destination', { ...form.data.shipping_destination, full_name: event.target.value })}
          />
          <Input
            label={t('checkout.email')}
            type="email"
            value={form.data.email}
            error={errors.email}
            readOnly={Boolean(page.props.auth?.user?.email)}
            helperText={page.props.auth?.user?.email ? 'Signed-in account email. Confirmation is sent here.' : 'Order confirmation and payment updates are sent here.'}
            onChange={(event) => {
              if (page.props.auth?.user?.email) {
                return;
              }
              form.setData('email', event.target.value);
            }}
          />
          <Input
            label={t('checkout.phone')}
            type="tel"
            autoComplete="tel"
            required
            value={form.data.shipping_destination.phone ?? ''}
            error={errors['shipping_destination.phone']}
            helperText={t('checkout.phoneHelper')}
            onChange={(event) => form.setData('shipping_destination', { ...form.data.shipping_destination, phone: event.target.value })}
          />

          {addresses.length > 0 ? (
            <fieldset className="rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-900">{t('checkout.deliveryAddress')}</legend>
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="address_mode"
                    checked={mode === 'saved'}
                    onChange={() => {
                      setMode('saved');
                      if (addresses[0]) {
                        applyAddress(addresses[0]);
                      }
                    }}
                  />
                  {t('checkout.savedAddress')}
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="address_mode"
                    checked={mode === 'new'}
                    onChange={() => {
                      setMode('new');
                      form.setData('address_id', '');
                    }}
                  />
                  {t('checkout.newAddress')}
                </label>
              </div>
              {mode === 'saved' ? (
                <div className="mt-3 space-y-2">
                  {addresses.map((address) => (
                    <label key={address.id} className="block cursor-pointer rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-blue-500">
                      <input
                        type="radio"
                        name="saved_address"
                        className="mr-2"
                        checked={form.data.address_id === address.id}
                        onChange={() => applyAddress(address)}
                      />
                      {address.full_name}, {address.address_line_1}, {address.city} {address.postal_code}
                    </label>
                  ))}
                </div>
              ) : null}
            </fieldset>
          ) : null}

          {showAddressFields ? (
            <>
              <Input
                label={t('checkout.address1')}
                value={form.data.shipping_destination.address_line_1}
                error={errors['shipping_destination.address_line_1']}
                onChange={(event) => form.setData('shipping_destination', { ...form.data.shipping_destination, address_line_1: event.target.value })}
              />
              <Input
                label={t('checkout.address2')}
                value={form.data.shipping_destination.address_line_2 ?? ''}
                onChange={(event) => form.setData('shipping_destination', { ...form.data.shipping_destination, address_line_2: event.target.value })}
              />
              <Input
                label={t('checkout.city')}
                value={form.data.shipping_destination.city}
                error={errors['shipping_destination.city']}
                onChange={(event) => form.setData('shipping_destination', { ...form.data.shipping_destination, city: event.target.value })}
              />
              <Input
                label={t('checkout.postcode')}
                value={form.data.shipping_destination.postal_code}
                error={errors['shipping_destination.postal_code']}
                onChange={(event) => form.setData('shipping_destination', { ...form.data.shipping_destination, postal_code: event.target.value })}
              />
              <div>
                <label htmlFor="country-code" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {t('checkout.country')}
                </label>
                <select
                  id="country-code"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  value={form.data.shipping_destination.country_code}
                  onChange={(event) => {
                    const nextCode = event.target.value;
                    form.setData('shipping_destination', { ...form.data.shipping_destination, country_code: nextCode });
                    setShippingCountry(nextCode);
                  }}
                >
                  {(countries.length > 0 ? countries : [{ code: 'DE', name: 'Germany' }]).map((country) => (
                    <option key={country.code} value={country.code}>
                      {localizeCountryName(country.code, locale, country.name)}
                    </option>
                  ))}
                </select>
                {countryEstimate ? (
                  <p className="mt-1.5 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-slate-700">
                    {t('checkout.countryEstimateNote', {
                      country: localizeCountryName(activeCountryCode, locale, activeCountryCode),
                      method: countryEstimate.name,
                      days: countryEstimate.estimated_days,
                      rate: countryEstimate.is_free ? t('shipping.free') : formatMoney(countryEstimate.rate, activeCurrency),
                    })}
                  </p>
                ) : null}
                {errors['shipping_destination.country_code'] ? (
                  <p className="mt-1.5 text-xs text-rose-400" role="alert">
                    {errors['shipping_destination.country_code']}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}

          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.data.social_proof_opt_out}
              onChange={(event) => form.setData('social_proof_opt_out', event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
            />
            <span>
              Do not include my purchase in anonymized recent-order notices (no personal details are ever shown).
            </span>
          </label>
        </div>

        <aside className="lg:sticky lg:top-6">
          <OrderSummary
            items={items.map((item) => ({
              product_name: 'product_name' in item ? item.product_name : undefined,
              product_name_snapshot: 'product_name_snapshot' in item ? (item as { product_name_snapshot?: string }).product_name_snapshot : undefined,
              variant_name: item.variant_name,
              quantity: item.quantity,
              unit_price: item.unit_price,
              line_total: item.line_total,
              image_url: item.image_url,
            }))}
            totals={totals}
          />
          {(() => {
            const fieldSummaries = Object.entries(errors)
              .filter(([key, message]) => key !== 'checkout' && key !== 'message' && typeof message === 'string' && message.trim() !== '')
              .map(([, message]) => message)
              .slice(0, 3);
            if (fieldSummaries.length === 0) {
              return null;
            }
            return (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <p className="font-semibold">Please check required fields:</p>
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {fieldSummaries.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            );
          })()}
          <Button type="submit" variant="gold" className="mt-6 w-full" isLoading={submitting} disabled={submitting}>
            {t('checkout.continueDelivery')}
          </Button>
        </aside>
      </form>
    </StorefrontLayout>
  );
}
