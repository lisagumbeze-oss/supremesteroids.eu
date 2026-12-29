import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import type { HomepagePayload } from '@/types';

function CategoryCard({ category }: { category: HomepagePayload['categories'][number] }) {
  const [imageFailed, setImageFailed] = useState(false);
  const isPeptide = /peptide/i.test(category.slug || category.name);
  const imageSrc = category.image_url || (isPeptide ? '/assets/editorial/peptides-vials.jpg' : null);
  const showImage = Boolean(imageSrc) && !imageFailed;

  return (
    <Link
      href={category.url}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
    >
      <div className="aspect-[4/3] overflow-hidden border-b border-slate-100 bg-slate-50">
        {showImage ? (
          <img
            src={imageSrc!}
            alt={category.name}
            className="h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-slate-50 text-xs font-medium uppercase tracking-widest text-slate-400">
            {category.name.slice(0, 12)}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 transition-colors group-hover:text-brand">
            {category.name}
          </h3>
          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-brand" aria-hidden="true" />
        </div>
        {category.description ? (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{category.description}</p>
        ) : null}
        <p className="mt-auto pt-3 font-mono text-[11px] tabular-nums text-slate-400">
          {category.product_count} products
        </p>
      </div>
    </Link>
  );
}

export function CategoryShowcase({ categories }: { categories: HomepagePayload['categories'] }) {
  if (categories.length === 0) {
    return null;
  }

  return (
    <section id="categories" aria-labelledby="categories-heading" className="mt-16 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Browse</p>
          <h2 id="categories-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Shop by category
          </h2>
        </div>
        <Link href="/shop" className="text-sm font-semibold text-brand hover:underline">
          View full catalogue
        </Link>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category} />
        ))}
      </div>
    </section>
  );
}
