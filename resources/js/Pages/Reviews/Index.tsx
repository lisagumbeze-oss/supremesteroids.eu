import { Link, usePage } from '@inertiajs/react';
import { CheckCircle2, MessageSquarePlus, Search, ShieldCheck, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { StarRating } from '@/components/catalogue/LabVerificationBadge';
import { ProductReviewForm, type SubmittedReviewItem } from '@/components/catalogue/ProductReviewForm';
import { InfoPageChrome } from '@/components/content/InfoPageChrome';
import { fetchApprovedReviews } from '@/lib/firestoreStore';
import type { SeoProps } from '@/types';
import StorefrontLayout from '../../Layouts/StorefrontLayout';

type ReviewFeedItem = {
  id: string;
  product_slug: string;
  product_name: string;
  product_url: string;
  rating: number;
  title: string;
  body: string;
  display_name: string;
  region?: string | null;
  verified_purchase: boolean;
  created_at: string;
};

type ProductOption = {
  slug: string;
  name: string;
  brand: string | null;
};

type RatingFilter = 'ALL' | '5' | '4' | '3_UNDER';

export default function ReviewsIndex({
  reviews: initialReviews = [],
  products: productOptions = [],
  seo,
}: {
  reviews?: ReviewFeedItem[];
  products?: ProductOption[];
  seo?: SeoProps;
}) {
  const page = usePage<{ auth?: { user?: { name?: string; email?: string } | null } }>();
  const [liveReviews, setLiveReviews] = useState<ReviewFeedItem[]>([]);
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState(productOptions[0]?.slug ?? '');

  useEffect(() => {
    let active = true;
    void fetchApprovedReviews(undefined, 100)
      .then((rows) => {
        if (!active || rows.length === 0) return;
        setLiveReviews(
          rows.map((r) => ({
            id: r.id,
            product_slug: r.productSlug,
            product_name: r.productName,
            product_url: `/product/${r.productSlug}`,
            rating: r.rating,
            title: r.title,
            body: r.body,
            display_name: r.displayName,
            region: r.region ?? null,
            verified_purchase: r.verifiedPurchase,
            created_at:
              typeof r.createdAt === 'object' && r.createdAt
                ? new Date(r.createdAt.seconds * 1000).toISOString()
                : new Date().toISOString(),
          })),
        );
      })
      .catch(() => {
        // Non-fatal; server-rendered approved reviews remain visible
      });
    return () => {
      active = false;
    };
  }, []);

  const allReviews = useMemo(() => {
    const map = new Map<string, ReviewFeedItem>();
    for (const r of [...liveReviews, ...initialReviews]) {
      if (!map.has(r.id)) {
        map.set(r.id, r);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [liveReviews, initialReviews]);

  const stats = useMemo(() => {
    const total = allReviews.length;
    const verifiedCount = allReviews.filter((r) => r.verified_purchase).length;
    const average = total > 0 ? allReviews.reduce((sum, r) => sum + r.rating, 0) / total : 0;
    const distribution = [5, 4, 3, 2, 1].map((stars) => {
      const count = allReviews.filter((r) => Math.round(r.rating) === stars).length;
      return {
        stars,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });
    return { total, verifiedCount, average, distribution };
  }, [allReviews]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allReviews.filter((r) => {
      if (verifiedOnly && !r.verified_purchase) return false;
      if (ratingFilter === '5' && Math.round(r.rating) !== 5) return false;
      if (ratingFilter === '4' && Math.round(r.rating) !== 4) return false;
      if (ratingFilter === '3_UNDER' && Math.round(r.rating) > 3) return false;
      if (!q) return true;
      return (
        r.product_name.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q) ||
        r.display_name.toLowerCase().includes(q) ||
        (r.region || '').toLowerCase().includes(q)
      );
    });
  }, [allReviews, search, ratingFilter, verifiedOnly]);

  const matchingProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = q
      ? productOptions.filter(
          (p) => p.name.toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q),
        )
      : productOptions;
    return list.slice(0, 60);
  }, [productOptions, productQuery]);

  const selectedProduct =
    productOptions.find((p) => p.slug === selectedSlug) ?? matchingProducts[0] ?? productOptions[0];

  const handleReviewSubmitted = (submitted: SubmittedReviewItem, status: 'published' | 'pending') => {
    if (status === 'published') {
      setLiveReviews((prev) => [submitted, ...prev]);
    }
  };

  return (
    <StorefrontLayout seo={seo}>
      <InfoPageChrome
        title="Customer Reviews"
        activeSlug="reviews"
        answerCapsule="Verified EU customer reviews on discreet packaging, delivery speed, and product authenticity."
        extraBadges={<span className="text-slate-400">· Verified Storefront Feed</span>}
      >
        {/* Rating summary + breakdown */}
        <section className="not-prose mb-8 grid gap-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 md:grid-cols-12 md:p-6">
          <div className="flex flex-col justify-between md:col-span-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
                European Storefront Rating
              </p>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="font-mono text-4xl font-bold tabular-nums text-slate-900">
                  {stats.total > 0 ? stats.average.toFixed(1) : '—'}
                </span>
                <span className="text-sm font-medium text-slate-500">/ 5.0</span>
              </div>
              <div className="mt-2">
                <StarRating rating={stats.average} size="md" />
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Based on <span className="font-semibold text-slate-900">{stats.total}</span> approved reviews ·{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {stats.verifiedCount} verified purchase{stats.verifiedCount === 1 ? '' : 's'}
                </span>
              </p>
            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                {showForm ? 'Close review form' : 'Write a review'}
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-center space-y-2 md:col-span-7">
            {stats.distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs">
                <span className="inline-flex w-10 shrink-0 items-center gap-1 font-mono font-semibold tabular-nums text-slate-700">
                  {row.stars}
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${row.percent}%` }}
                  />
                </div>
                <span className="w-12 shrink-0 text-right font-mono tabular-nums text-slate-500">
                  {row.count} ({row.percent}%)
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Inline submission form */}
        {showForm && selectedProduct ? (
          <section className="not-prose mb-8 rounded-2xl border border-blue-200/80 bg-blue-50/30 p-4 sm:p-5">
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="review-product-search" className="block text-xs font-semibold text-slate-700">
                  Filter products
                </label>
                <input
                  id="review-product-search"
                  type="text"
                  value={productQuery}
                  onChange={(e) => {
                    setProductQuery(e.target.value);
                    const q = e.target.value.trim().toLowerCase();
                    const first = q
                      ? productOptions.find(
                          (p) => p.name.toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q),
                        )
                      : productOptions[0];
                    if (first) setSelectedSlug(first.slug);
                  }}
                  placeholder="Type product or brand name…"
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="review-product-select" className="block text-xs font-semibold text-slate-700">
                  Select product to review
                </label>
                <select
                  id="review-product-select"
                  value={selectedProduct.slug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:outline-none"
                >
                  {matchingProducts.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name} {p.brand ? `(${p.brand})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ProductReviewForm
              productSlug={selectedProduct.slug}
              productName={selectedProduct.name}
              initialName={page.props.auth?.user?.name ?? ''}
              initialEmail={page.props.auth?.user?.email ?? ''}
              onSubmitted={handleReviewSubmitted}
              compact
            />
          </section>
        ) : null}

        {/* Filters */}
        <section className="not-prose mb-6 flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reviews or products…"
              className="min-h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-brand focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'ALL', label: 'All' },
                { key: '5', label: '5 ★' },
                { key: '4', label: '4 ★' },
                { key: '3_UNDER', label: '≤ 3 ★' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRatingFilter(opt.key)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  ratingFilter === opt.key
                    ? 'border-brand bg-blue-50 text-brand'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand/40"
              />
              Verified only
            </label>
          </div>
        </section>

        {/* Reviews list */}
        <section className="not-prose">
          {filteredReviews.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">No reviews match your filter</p>
              <p className="mt-1 text-xs text-slate-500">Try clearing the search query or selecting All ratings.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredReviews.map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StarRating rating={review.rating} size="sm" />
                        <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
                          {review.rating.toFixed(1)}
                        </span>
                      </div>
                      {review.verified_purchase ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Verified purchase
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-3 text-sm font-bold text-slate-900">{review.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{review.body}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        {review.display_name}
                        {review.region ? (
                          <span className="font-normal text-slate-500"> · {review.region}</span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {new Intl.DateTimeFormat('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }).format(new Date(review.created_at))}
                      </p>
                    </div>

                    <Link
                      href={review.product_url}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      {review.product_name} →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </InfoPageChrome>
    </StorefrontLayout>
  );
}
