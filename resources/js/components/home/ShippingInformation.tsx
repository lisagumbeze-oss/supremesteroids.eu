import { Link, usePage } from '@inertiajs/react';
import { Globe } from 'lucide-react';
import { useEffect, useState } from 'react';
import { localizeCountryName, useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { HomepagePayload } from '@/types';

type ShippingMethodEstimate = {
  code: string;
  name: string;
  estimated_days?: string | null;
  rate_amount?: string | number;
  rate?: string | number;
  is_eligible_for_free_threshold?: boolean;
};

type CountryOption = { code: string; name: string };

export function ShippingInformation({ shipping }: { shipping: HomepagePayload['shipping'] }) {
  const { locale, shippingCountry, setShippingCountry, t } = useI18n();
  const { chrome } = usePage<{ chrome?: { countries?: CountryOption[] } }>().props;
  const countries: CountryOption[] = chrome?.countries ?? [
    { code: 'NL', name: 'Netherlands' },
    { code: 'DE', name: 'Germany' },
    { code: 'FR', name: 'France' },
    { code: 'ES', name: 'Spain' },
    { code: 'BE', name: 'Belgium' },
    { code: 'IT', name: 'Italy' },
    { code: 'AT', name: 'Austria' },
    { code: 'PT', name: 'Portugal' },
    { code: 'IE', name: 'Ireland' },
    { code: 'PL', name: 'Poland' },
    { code: 'SE', name: 'Sweden' },
    { code: 'DK', name: 'Denmark' },
  ];

  const [imageFailed, setImageFailed] = useState(false);
  const [liveMethods, setLiveMethods] = useState<ShippingMethodEstimate[]>(shipping.methods ?? []);
  const [loadingEstimate, setLoadingEstimate] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingEstimate(true);
    fetch(
      `/api/shipping-estimate?country=${encodeURIComponent(shippingCountry)}&locale=${encodeURIComponent(locale)}&subtotal=0`,
      { headers: { Accept: 'application/json' } },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { methods?: ShippingMethodEstimate[] } | null) => {
        if (!active || !payload?.methods?.length) return;
        setLiveMethods(payload.methods);
      })
      .catch(() => {
        // Retain previous methods
      })
      .finally(() => {
        if (active) setLoadingEstimate(false);
      });

    return () => {
      active = false;
    };
  }, [shippingCountry, locale]);

  if (!liveMethods.length && !shipping.methods?.length) {
    return null;
  }

  const methods = liveMethods.length ? liveMethods : shipping.methods;
  const thresholdLabel = formatMoney(shipping.free_shipping_threshold, shipping.currency);

  return (
    <section aria-labelledby="shipping-heading" className="mt-16 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="grid items-stretch lg:grid-cols-12">
        <div className="min-h-[220px] border-b border-slate-200 bg-slate-100 lg:col-span-5 lg:border-b-0 lg:border-r">
          {!imageFailed ? (
            <img
              src="/assets/editorial/eu-packaging.jpg"
              alt="Plain discreet European Union shipping parcel with tracked label"
              className="h-full w-full object-cover"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-xs uppercase tracking-widest text-slate-400">
              Discreet EU Dispatch
            </div>
          )}
        </div>

        <div className="p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
                {t('shipping.eyebrow')}
              </p>
              <h2 id="shipping-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                {t('shipping.heading')}
              </h2>
            </div>

            <div className="shrink-0">
              <label
                htmlFor="eu-shipping-country-select"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500"
              >
                <Globe className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                {t('shipping.countryLabel')}
              </label>
              <select
                id="eu-shipping-country-select"
                value={shippingCountry}
                onChange={(e) => setShippingCountry(e.target.value)}
                className="min-h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
              >
                {countries.map((country) => (
                  <option key={country.code} value={country.code}>
                    {localizeCountryName(country.code, locale, country.name)} ({country.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="mt-2.5 text-sm text-slate-600">
            {t('shipping.subtitle', { threshold: thresholdLabel })}
          </p>

          <div className="mt-6 overflow-x-auto">
            <table className={`w-full border-collapse text-left text-sm transition-opacity ${loadingEstimate ? 'opacity-65' : ''}`}>
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="pb-2.5 pr-4">{t('shipping.methodCol')}</th>
                  <th className="pb-2.5 pr-4">{t('shipping.estimateCol')}</th>
                  <th className="pb-2.5 text-right">{t('shipping.rateCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {methods.map((method) => (
                  <tr key={method.code}>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {method.name}
                      {method.is_eligible_for_free_threshold ? (
                        <span className="ml-2 text-xs font-normal text-emerald-700">
                          {t('shipping.freeOver', { threshold: thresholdLabel })}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {loadingEstimate ? t('shipping.loading') : method.estimated_days || 'Tracked'}
                    </td>
                    <td className="py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                      {formatMoney(method.rate_amount ?? method.rate ?? '0.00', shipping.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5">
            <Link href="/delivery-info" className="text-xs font-semibold text-brand hover:underline">
              {t('shipping.readGuide')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
