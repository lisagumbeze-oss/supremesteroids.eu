import StorefrontLayout from '../../Layouts/StorefrontLayout';
import { Link } from '@inertiajs/react';
import { Layers, ShieldCheck } from 'lucide-react';
import { CuratedBundles } from '@/components/home/CuratedBundles';
import { VOLUME_TIERS } from '@/lib/volumeTiers';
import type { CuratedBundle, SeoProps } from '@/types';

export default function BundlesPage({
  bundles = [],
  seo,
}: {
  bundles?: CuratedBundle[];
  seo?: SeoProps;
}) {
  return (
    <StorefrontLayout seo={seo}>
      <div className="border-b border-slate-200 pb-6">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          Multi-Pack &amp; Stack Pricing
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Curated Bundles &amp; Volume Tiers
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Order goal-based stacks in one click for an automatic 10% bundle discount, or scale individual vials and packs for up to 15% off per line. Every discount stacks automatically with the 20% crypto checkout discount.
        </p>
      </div>

      <section aria-labelledby="volume-tiers-heading" className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="volume-tiers-heading" className="text-lg font-bold text-slate-900">
              Automatic multi-unit volume tiers
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Applied live on any single product listing inside your basket and checkout — no promo codes needed.
            </p>
          </div>
          <Link href="/shop" className="text-sm font-semibold text-brand hover:underline">
            Browse catalogue
          </Link>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {VOLUME_TIERS.map((tier) => (
            <div
              key={tier.label}
              className={`rounded-xl border p-4 ${
                tier.discountPercent >= 15
                  ? 'border-emerald-300 bg-emerald-50/50'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">{tier.label}</p>
                {tier.badge ? (
                  <span className="text-[11px] font-semibold text-emerald-700">{tier.badge}</span>
                ) : null}
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                {tier.discountPercent > 0 ? `−${tier.discountPercent}%` : 'Standard'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {tier.discountPercent > 0
                  ? `Automatic savings on ${tier.label.toLowerCase()} of the same SKU.`
                  : 'Regular EUR catalogue price.'}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-4 inline-flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          All items ship factory-sealed with batch verification codes. Orders over €351.00 qualify for free EU Standard Delivery.
        </p>
      </section>

      <CuratedBundles
        bundles={bundles}
        heading="All goal-based stacks"
        showHeaderLink={false}
      />
    </StorefrontLayout>
  );
}
