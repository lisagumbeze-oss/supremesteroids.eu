import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import type { HomepagePayload } from '@/types';

function inPageHash(url: string): string | null {
  if (url.startsWith('#')) return url;
  if (url.startsWith('/#')) return url.slice(1);
  try {
    const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    if (typeof window !== 'undefined' && parsed.pathname === window.location.pathname && parsed.hash) {
      return parsed.hash;
    }
  } catch {
    // Fall through
  }
  return null;
}

function scrollToHash(hash: string) {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (window.location.hash !== hash) {
    history.pushState(null, '', hash);
  }
}

export function HeroSection({ hero }: { hero: HomepagePayload['hero'] & { image_url?: string } }) {
  const [imageFailed, setImageFailed] = useState(false);
  const secondaryHash = inPageHash(hero.secondary_cta.url);
  const heroImage = hero.image_url || '/assets/editorial/hero-clinical.jpg';

  const onSecondaryClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!secondaryHash) return;
    event.preventDefault();
    scrollToHash(secondaryHash);
  };

  return (
    <section
      aria-labelledby="hero-heading"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
    >
      <div className="grid items-stretch lg:grid-cols-12">
        <div className="flex flex-col justify-center px-6 py-10 sm:px-10 sm:py-14 lg:col-span-6 lg:px-12 lg:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            {hero.eyebrow || 'European Storefront · EUR'}
          </p>

          <h1
            id="hero-heading"
            className="mt-3 text-balance text-3xl font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem]"
          >
            {hero.headline}
          </h1>

          <p className="mt-4 max-w-lg text-pretty text-base leading-relaxed text-slate-600">
            {hero.description}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link
              href={hero.primary_cta.url}
              prefetch="mount"
              cacheFor="2m"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              {hero.primary_cta.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            {secondaryHash ? (
              <a
                href={secondaryHash}
                onClick={onSecondaryClick}
                className="inline-flex h-11 items-center rounded-lg px-2 text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
              >
                {hero.secondary_cta.label}
              </a>
            ) : (
              <Link
                href={hero.secondary_cta.url}
                prefetch="hover"
                cacheFor="2m"
                className="inline-flex h-11 items-center rounded-lg px-2 text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
              >
                {hero.secondary_cta.label}
              </Link>
            )}
          </div>

          <p className="mt-8 border-t border-slate-100 pt-5 text-xs text-slate-500">
            Free EU Standard over <span className="font-mono font-medium text-slate-700">€351.00</span> · Discreet tracked dispatch · SEPA &amp; crypto
          </p>
        </div>

        <div className="relative min-h-[260px] border-t border-slate-200 bg-slate-100 lg:col-span-6 lg:min-h-[420px] lg:border-l lg:border-t-0">
          {!imageFailed ? (
            <img
              src={heroImage}
              alt="Clinical laboratory packaging and sealed pharmaceutical vials"
              className="h-full w-full object-cover"
              fetchPriority="high"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-50 to-slate-100 p-8 text-center">
              <p className="text-sm font-medium text-slate-500">Supreme Steroids EU · Clinical Retail Catalogue</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
