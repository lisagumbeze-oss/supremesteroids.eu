import StorefrontLayout from '../../Layouts/StorefrontLayout';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Clock, Plus, ShieldCheck, Sparkles, Tag, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Breadcrumbs } from '@/components/catalogue/Breadcrumbs';
import { ProductCard } from '@/components/ProductCard';
import { AnswerCapsule } from '@/components/seo/AnswerCapsule';
import type { ProductCard as ProductCardType, SeoProps } from '@/types';

interface PromoConfig {
  campaignId: string;
  name: string;
  badge: string;
  headline: string;
  subheadline: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  freeShippingThresholdEur: number;
  spendTiers: Array<{ minSpendEur: number; discountEur: number; label: string }>;
  terms: string;
}

function useCountdown(endsAtIso: string, active: boolean) {
  const [remaining, setRemaining] = useState<{ days: number; hours: number; mins: number } | null>(null);

  useEffect(() => {
    if (!active) return;
    const endMs = Date.parse(endsAtIso);
    if (!Number.isFinite(endMs)) return;

    const tick = () => {
      const diff = Math.max(0, endMs - Date.now());
      if (diff <= 0) {
        setRemaining(null);
        return;
      }
      const totalMins = Math.floor(diff / 60_000);
      const days = Math.floor(totalMins / (60 * 24));
      const hours = Math.floor((totalMins % (60 * 24)) / 60);
      const mins = totalMins % 60;
      setRemaining({ days, hours, mins });
    };

    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [endsAtIso, active]);

  return remaining;
}

export default function DealsPage({
  promo,
  is_ended = false,
  products = [],
  faqs = [],
  answer_capsule = null,
  structured_data = [],
  seo,
}: {
  promo: PromoConfig;
  is_ended?: boolean;
  products?: ProductCardType[];
  faqs?: Array<{ question: string; answer: string }>;
  answer_capsule?: string | null;
  structured_data?: Array<Record<string, unknown>>;
  seo?: SeoProps;
}) {
  const countdown = useCountdown(promo.endsAt, !is_ended);

  return (
    <StorefrontLayout seo={seo}>
      <Head>
        {structured_data.map((schema, i) => (
          <script key={i} type="application/ld+json">
            {JSON.stringify(schema)}
          </script>
        ))}
      </Head>

      <Breadcrumbs
        items={[
          { name: 'Home', url: '/' },
          { name: is_ended ? 'Deals & Offers' : promo.name, url: '/deals' },
        ]}
      />

      {/* Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-[#070a18] via-[#0f1c47] to-[#172554] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/20 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {is_ended ? 'Ongoing EU Store Offers' : promo.badge}
            </span>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
              {is_ended ? 'Current Offers, Bundles & Wholesale' : promo.headline}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              {is_ended
                ? 'Our New Year 2027 seasonal event has ended. You can still save 10% on curated Bundles, 10%–30% on mix-and-match Wholesale orders, or 20% automatically with cryptocurrency checkout.'
                : promo.subheadline}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="motion-press inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
              >
                Shop eligible products <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/wholesale"
                className="motion-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Wholesale (up to 30% off)
              </Link>
            </div>
          </div>

          {!is_ended && countdown ? (
            <div className="shrink-0 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Event ends 12 Jan 2027 (CET)
              </p>
              <div className="mt-3 flex items-center gap-3 text-center font-mono">
                {[
                  { v: countdown.days, l: 'Days' },
                  { v: countdown.hours, l: 'Hrs' },
                  { v: countdown.mins, l: 'Min' },
                ].map((unit) => (
                  <div key={unit.l} className="min-w-[58px] rounded-xl bg-[#070a18]/70 px-3 py-2">
                    <p className="text-2xl font-extrabold text-white">{String(unit.v).padStart(2, '0')}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">{unit.l}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {answer_capsule ? (
        <div className="mt-6">
          <AnswerCapsule text={answer_capsule} />
        </div>
      ) : null}

      {/* Spend & Save Tier Cards */}
      {!is_ended ? (
        <section aria-labelledby="promo-tiers-heading" data-animate="fade-up" className="mt-10">
          <h2 id="promo-tiers-heading" className="text-xl font-bold text-slate-900">
            Automatic Spend &amp; Save Tiers (No Code Required)
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {promo.spendTiers.map((tier) => (
              <div key={tier.minSpendEur} className="rounded-xl border border-slate-200 bg-white p-5">
                <Tag className="h-5 w-5 text-brand" aria-hidden="true" />
                <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Spend €{tier.minSpendEur}+
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900">Save €{tier.discountEur}</p>
                <p className="mt-1 text-xs text-slate-500">Applied automatically at cart &amp; checkout.</p>
              </div>
            ))}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
              <Truck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Lowered EU Shipping
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-950">
                Free at €{promo.freeShippingThresholdEur}
              </p>
              <p className="mt-1 text-xs text-emerald-800">Down from €351.00 during the event.</p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Eligible Featured Deals Grid */}
      {products.length > 0 ? (
        <section aria-labelledby="deals-grid-heading" data-animate="fade-up" className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Eligible EU Stock</p>
              <h2 id="deals-grid-heading" className="mt-1 text-2xl font-bold text-slate-900">
                Popular Compounds for This Event
              </h2>
            </div>
            <Link href="/shop" className="text-sm font-semibold text-brand hover:underline">
              Browse all 466 products →
            </Link>
          </div>
          <div data-stagger className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Plain-Language Terms */}
      <section data-animate="fade-up" className="mt-12 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">Offer Terms &amp; Transparency</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{promo.terms}</p>
      </section>

      {/* FAQ */}
      {faqs.length > 0 ? (
        <section aria-labelledby="deals-faq-heading" data-animate="fade-up" className="mt-12">
          <h2 id="deals-faq-heading" className="border-b border-slate-200 pb-4 text-2xl font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="mt-2 divide-y divide-slate-200 border-b border-slate-200">
            {faqs.map((item) => (
              <details key={item.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 hover:text-brand">
                  <span>{item.question}</span>
                  <Plus className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-45 group-open:text-brand" aria-hidden="true" />
                </summary>
                <p className="motion-faq-body mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
    </StorefrontLayout>
  );
}
