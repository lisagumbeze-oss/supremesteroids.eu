import { Link } from '@inertiajs/react';
import { useState } from 'react';
import type { HomepagePayload } from '@/types';

function BrandTile({ brand }: { brand: HomepagePayload['brands'][number] }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showLogo = Boolean(brand.logo_url) && !imageFailed;

  return (
    <Link
      href={brand.url}
      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-sm"
    >
      <div className="flex h-12 items-center">
        {showLogo ? (
          <img
            src={brand.logo_url!}
            alt={`${brand.name} logo`}
            className="max-h-10 max-w-[140px] object-contain opacity-90 transition-opacity group-hover:opacity-100"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="font-display text-base font-bold tracking-tight text-slate-900 group-hover:text-brand">
            {brand.name}
          </span>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-xs font-medium text-slate-700 group-hover:text-brand">{brand.name}</span>
        <span className="text-[11px] font-medium text-brand">Explore</span>
      </div>
    </Link>
  );
}

export function BrandShowcase({ brands }: { brands: HomepagePayload['brands'] }) {
  if (brands.length === 0) {
    return null;
  }

  return (
    <section id="brands" aria-labelledby="brands-heading" className="mt-16 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Manufacturers</p>
          <h2 id="brands-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Featured brands
          </h2>
        </div>
        <Link href="/shop" className="text-sm font-semibold text-brand hover:underline">
          All brands
        </Link>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {brands.map((brand) => (
          <BrandTile key={brand.id} brand={brand} />
        ))}
      </div>
    </section>
  );
}
