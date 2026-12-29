import { Link } from '@inertiajs/react';
import { CheckCircle2, FlaskConical, ShieldCheck } from 'lucide-react';
import { StarRating } from '@/components/catalogue/LabVerificationBadge';
import { useI18n } from '@/lib/i18n';
import type { HomepagePayload } from '@/types';

const LAB_STANDARDS = [
  {
    icon: FlaskConical,
    title: 'HPLC Batch Screening',
    description: 'Third-party purity and identity documentation referenced per production lot.',
  },
  {
    icon: ShieldCheck,
    title: 'Tamper-Evident Seals',
    description: 'Factory-sealed manufacturer packaging and holograms checked before dispatch.',
  },
  {
    icon: CheckCircle2,
    title: 'Batch Code Reference',
    description: 'Traceable lot IDs and verification codes linked across catalogue listings.',
  },
];

export function ApprovedReviews({ reviews }: { reviews?: HomepagePayload['reviews'] }) {
  const { t } = useI18n();
  if (!reviews || reviews.length === 0) {
    return null;
  }

  const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="mt-16 scroll-mt-24">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
            {t('reviews.eyebrow')}
          </p>
          <h2 id="reviews-heading" className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {t('reviews.heading')}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2.5 text-sm text-slate-600">
            <StarRating rating={average} size="md" />
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
              {average.toFixed(1)} / 5
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span className="text-xs font-medium text-slate-600">
              {t('reviews.countLabel', { count: reviews.length })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-5 text-sm font-semibold">
          <Link href="/lab-tests" className="whitespace-nowrap text-emerald-700 hover:underline">
            {t('reviews.labStandards')}
          </Link>
          <Link href="/reviews" className="whitespace-nowrap text-brand hover:underline">
            {t('reviews.allReviews')}
          </Link>
        </div>
      </div>

      <div className="mt-6 grid divide-y divide-slate-200 rounded-xl border border-emerald-200/80 bg-emerald-50/40 md:grid-cols-3 md:divide-x md:divide-y-0">
        {LAB_STANDARDS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="flex items-start gap-3 p-4 md:p-5">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.description}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {reviews.slice(0, 6).map((review) => (
          <article
            key={review.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <StarRating rating={review.rating} size="sm" />
                {review.verified_purchase ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('reviews.verifiedPurchase')}
                  </span>
                ) : null}
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{review.title || 'Verified customer review'}</h3>
              {review.body ? (
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{review.body}</p>
              ) : null}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-xs font-medium text-slate-500">
                {review.display_name || 'Verified EU customer'}
              </p>
              {review.product_url && review.product_name ? (
                <Link
                  href={review.product_url}
                  className="mt-1 inline-flex text-xs font-semibold text-brand hover:underline"
                >
                  {review.product_name}
                </Link>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
