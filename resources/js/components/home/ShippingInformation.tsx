import { Link } from '@inertiajs/react';
import { useState } from 'react';
import type { HomepagePayload } from '@/types';
import { formatMoney } from '@/lib/money';

export function ShippingInformation({ shipping }: { shipping: HomepagePayload['shipping'] }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!shipping.methods?.length) {
    return null;
  }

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
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Fulfilment</p>
          <h2 id="shipping-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            European delivery rates
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Unmarked, plain packaging dispatched from our EU hub. Free EU Standard delivery applies automatically on orders over{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {formatMoney(shipping.free_shipping_threshold, shipping.currency)}
            </span>
            .
          </p>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="pb-2.5 pr-4">Method</th>
                  <th className="pb-2.5 pr-4">Estimate</th>
                  <th className="pb-2.5 text-right">Rate (EUR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shipping.methods.map((method) => (
                  <tr key={method.code}>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {method.name}
                      {method.is_eligible_for_free_threshold ? (
                        <span className="ml-2 text-xs font-normal text-emerald-700">Free ≥ {formatMoney(shipping.free_shipping_threshold, shipping.currency)}</span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{method.estimated_days || 'Tracked'}</td>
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
              Read full EU shipping &amp; customs guide
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
