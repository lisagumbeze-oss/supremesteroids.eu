import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { HomepagePayload, ProductCard } from '@/types';

const CRYPTO_DISCOUNT_MULTIPLIER = 0.8; // 20% crypto discount

function HeroMarqueeCard({ product, cryptoLabel }: { product: ProductCard; cryptoLabel: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  const currency = product.pricing?.currency ?? 'EUR';
  const regularPrice = Number(product.pricing?.effective_price ?? 0);
  const cryptoPrice = Number.isFinite(regularPrice) ? regularPrice * CRYPTO_DISCOUNT_MULTIPLIER : 0;
  const brandLabel = (product.brand || product.category || 'LAB TESTED').toUpperCase();

  return (
    <Link
      href={`/product/${product.slug}`}
      prefetch="hover"
      cacheFor="1m"
      className="group flex w-[210px] shrink-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_12px_30px_rgba(0,0,0,0.35)] transition-transform duration-200 hover:-translate-y-1 sm:w-[228px]"
    >
      <div className="flex aspect-[4/3.6] items-center justify-center overflow-hidden bg-slate-50/70 p-4">
        {product.image_url && !imageFailed ? (
          <img
            src={product.image_url}
            alt={product.image_alt || product.name}
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-slate-100 to-slate-50 px-3 text-center">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1e6fd9]">Batch Verified</span>
            <span className="line-clamp-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              {brandLabel}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-[10px] font-bold uppercase tracking-[0.08em] text-[#3b5bfd]">
          {brandLabel}
        </p>

        <h3 className="mt-1 line-clamp-2 min-h-[2.45rem] text-[13.5px] font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#2f54f5]">
          {product.name}
        </h3>

        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-3">
          <span className="font-mono text-[15px] font-bold tabular-nums text-slate-900">
            {formatMoney(regularPrice, currency)}
          </span>
          {regularPrice > 0 ? (
            <span className="font-mono text-[11px] font-medium tabular-nums text-[#6b4eff]">
              {formatMoney(cryptoPrice, currency)} {cryptoLabel}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

export function HeroSection({ hero }: { hero: HomepagePayload['hero'] & { image_url?: string } }) {
  const { t } = useI18n();
  const allProducts = (hero.products ?? []).filter(Boolean);
  const withPhotos = allProducts.filter((p) => Boolean(p.image_url));
  const products = withPhotos.length > 0 ? withPhotos : allProducts;
  // Ensure the marquee track is wide enough for a seamless -50% infinite loop
  const baseTrack =
    products.length > 0 && products.length < 6
      ? [...products, ...products]
      : products;
  const loopTrack = [...baseTrack, ...baseTrack];

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden rounded-[24px] bg-[#070a18] text-white shadow-[0_20px_50px_-20px_rgba(7,10,24,0.65)]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 60% 80% at 6% 12%, rgba(30, 58, 168, 0.55) 0%, rgba(16, 26, 78, 0.18) 45%, transparent 72%), radial-gradient(ellipse 45% 65% at 95% 96%, rgba(109, 40, 217, 0.42) 0%, rgba(55, 22, 108, 0.15) 50%, transparent 75%)',
      }}
    >
      <div className="grid items-center lg:min-h-[380px] lg:grid-cols-12">
        {/* Left copy zone */}
        <div className="relative z-20 flex flex-col items-start px-7 pb-6 pt-10 sm:px-11 sm:py-12 lg:col-span-5 lg:py-14 lg:pl-12 lg:pr-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-200 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6d8dff]" aria-hidden="true" />
            {t('hero.eyebrow')}
          </span>

          <h1
            id="hero-heading"
            className="mt-5 text-balance font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl lg:text-[3.15rem]"
          >
            {t('hero.headline')}
          </h1>

          <p className="mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-slate-300/90">
            {t('hero.description')}
          </p>

          <div className="mt-7">
            <Link
              href={hero.primary_cta?.url || '/category/peptides'}
              prefetch="mount"
              cacheFor="2m"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-[#2f54f5] px-7 text-[15px] font-semibold text-white shadow-[0_8px_24px_-6px_rgba(47,84,245,0.7)] transition-colors hover:bg-[#2546d9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070a18]"
            >
              {t('hero.cta')}
            </Link>
          </div>
        </div>

        {/* Right infinitely scrolling product marquee */}
        <div className="hero-marquee-wrap relative z-10 overflow-hidden pb-10 pt-2 lg:col-span-7 lg:py-10">
          {/* Subtle left edge dark mask so cards glide smoothly out from behind left column */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-20 lg:block"
            style={{
              background:
                'linear-gradient(90deg, #070a18 0%, rgba(7, 10, 24, 0.72) 45%, rgba(7, 10, 24, 0) 100%)',
            }}
            aria-hidden="true"
          />
          {/* Subtle right edge dark vignette */}
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-20 w-8"
            style={{
              background:
                'linear-gradient(270deg, rgba(7, 10, 24, 0.5) 0%, rgba(7, 10, 24, 0) 100%)',
            }}
            aria-hidden="true"
          />

          {loopTrack.length > 0 ? (
            <div className="animate-hero-marquee flex w-max gap-4 px-6 lg:px-0">
              {loopTrack.map((product, index) => (
                <HeroMarqueeCard key={`${product.id}-${index}`} product={product} cryptoLabel={t('hero.withCrypto')} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
