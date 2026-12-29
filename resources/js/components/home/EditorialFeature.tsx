import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import type { HomepagePayload } from '@/types';

export function EditorialFeature({ editorial }: { editorial: NonNullable<HomepagePayload['editorial']> }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imgSrc = editorial.image_url || '/assets/editorial/lab-quality.jpg';

  return (
    <section aria-labelledby="editorial-heading" className="mt-16 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="grid items-stretch lg:grid-cols-12">
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 lg:p-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">{editorial.label}</p>
          <h2 id="editorial-heading" className="mt-2 text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {editorial.heading}
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">{editorial.body}</p>
          <div className="mt-6">
            <Link
              href={editorial.cta.url}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-900 transition-colors hover:border-brand hover:text-brand"
            >
              {editorial.cta.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="min-h-[240px] border-t border-slate-200 bg-slate-100 lg:col-span-6 lg:border-l lg:border-t-0">
          {!imageFailed ? (
            <img
              src={imgSrc}
              alt="Laboratory purity testing and documentation standards"
              className="h-full w-full object-cover"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.2em] text-slate-400">
              Quality Standards
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
