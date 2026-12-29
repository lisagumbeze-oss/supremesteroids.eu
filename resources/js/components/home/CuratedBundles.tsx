import { Link } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, Layers, PackagePlus } from 'lucide-react';
import { useState } from 'react';
import { publishCart } from '@/lib/cartApi';
import { csrfHeaders } from '@/lib/http';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { CartPayload, CuratedBundle } from '@/types';

export function CuratedBundles({
  bundles = [],
  heading,
  showHeaderLink = true,
  defaultGoal = 'All',
}: {
  bundles?: CuratedBundle[];
  heading?: string;
  showHeaderLink?: boolean;
  defaultGoal?: string;
}) {
  const { t } = useI18n();
  const [selectedGoal, setSelectedGoal] = useState(defaultGoal);
  const [addingSlug, setAddingSlug] = useState<string | null>(null);
  const [addedSlug, setAddedSlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!bundles || bundles.length === 0) {
    return null;
  }

  const goals = ['All', ...Array.from(new Set(bundles.map((b) => b.goal)))];
  const visible = selectedGoal === 'All' ? bundles : bundles.filter((b) => b.goal === selectedGoal);

  const addBundle = async (bundle: CuratedBundle) => {
    if (addingSlug) {
      return;
    }
    setErrorMsg(null);
    setAddingSlug(bundle.slug);
    try {
      const response = await fetch(`/cart/bundles/${encodeURIComponent(bundle.slug)}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...csrfHeaders(),
        },
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || 'This bundle could not be added right now.');
      }
      const payload = (await response.json()) as { cart: CartPayload };
      if (payload.cart) {
        publishCart(payload.cart);
      }
      setAddedSlug(bundle.slug);
      window.setTimeout(() => {
        setAddedSlug((current) => (current === bundle.slug ? null : current));
      }, 2400);
      window.dispatchEvent(new CustomEvent('ss:open-cart'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'This bundle could not be added right now.');
    } finally {
      setAddingSlug(null);
    }
  };

  return (
    <section id="bundles" aria-labelledby="bundles-heading" className="mt-16 scroll-mt-24">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            {t('bundles.eyebrow')}
          </p>
          <h2 id="bundles-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {heading ?? t('bundles.heading')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('bundles.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div
            role="tablist"
            aria-label="Filter bundles by goal"
            className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100/80 p-1"
          >
            {goals.map((goal) => {
              const active = selectedGoal === goal;
              return (
                <button
                  key={goal}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedGoal(goal)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {goal}
                </button>
              );
            })}
          </div>

          {showHeaderLink ? (
            <Link
              href="/bundles"
              className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-brand hover:underline"
            >
              {t('bundles.allBundles')}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700" role="alert">
          {errorMsg}
        </p>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {visible.map((bundle) => {
          const isAdding = addingSlug === bundle.slug;
          const isAdded = addedSlug === bundle.slug;

          return (
            <article
              key={bundle.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 sm:p-6"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand">
                      {bundle.goal}
                    </p>
                    <h3 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
                      {bundle.name}
                    </h3>
                  </div>
                  <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-emerald-700">
                    {t('bundles.savePct', { pct: bundle.discount_percent })}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {bundle.description}
                </p>

                <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/50">
                  {bundle.items.map((item) => (
                    <li key={item.product_id} className="flex items-center gap-3 p-2.5 sm:p-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                            SKU
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/product/${item.slug}`}
                          className="block truncate text-xs font-semibold text-slate-900 hover:text-brand hover:underline"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {item.brand ? `${item.brand} · ` : ''}Qty {item.quantity}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-slate-600">
                        {formatMoney(item.unit_price, bundle.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-xl font-bold tabular-nums text-slate-900">
                      {formatMoney(bundle.bundle_total, bundle.currency)}
                    </span>
                    <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                      {formatMoney(bundle.regular_total, bundle.currency)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-emerald-700">
                    {t('bundles.saves')}{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatMoney(bundle.savings_amount, bundle.currency)}
                    </span>{' '}
                    · {t('bundles.withCrypto')}:{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatMoney(bundle.crypto_total, bundle.currency)}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={Boolean(addingSlug)}
                  onClick={() => void addBundle(bundle)}
                  className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    isAdded
                      ? 'bg-emerald-600 text-white'
                      : 'bg-brand text-white hover:bg-blue-700'
                  }`}
                >
                  {isAdded ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {t('bundles.addedBtn')}
                    </>
                  ) : (
                    <>
                      <PackagePlus className="h-4 w-4" aria-hidden="true" />
                      {isAdding ? t('bundles.addingBtn') : t('bundles.addBtn')}
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
