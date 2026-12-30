import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Sparkles, Truck } from 'lucide-react';

interface ActivePromo {
  campaignId: string;
  name: string;
  badge: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  ctaUrl: string;
  endsAt: string;
  freeShippingThresholdEur: number;
  spendTiers: Array<{ minSpendEur: number; discountEur: number; label: string }>;
}

export function PromoBanner() {
  const { active_promo } = usePage<{ active_promo?: ActivePromo | null }>().props;
  if (!active_promo) return null;

  return (
    <section
      aria-label={active_promo.name}
      className="mt-6 overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 via-white to-indigo-50 px-5 py-4 shadow-xs sm:px-7 sm:py-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {active_promo.badge}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              Free EU shipping at €{active_promo.freeShippingThresholdEur}
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg">{active_promo.headline}</h2>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
            {active_promo.spendTiers.map((t) => t.label).join(' · ')} — applied automatically at checkout.
          </p>
        </div>

        <Link
          href={active_promo.ctaUrl || '/deals'}
          prefetch="hover"
          cacheFor="2m"
          className="motion-press inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand px-5 py-2 text-xs font-semibold text-white hover:bg-brand-dark sm:text-sm"
        >
          {active_promo.ctaLabel || 'View Deals'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
