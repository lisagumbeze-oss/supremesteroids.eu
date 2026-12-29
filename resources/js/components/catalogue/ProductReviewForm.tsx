import { Link } from '@inertiajs/react';
import { CheckCircle2, ShieldCheck, Star } from 'lucide-react';
import { useState } from 'react';
import { persistProductReviewSubmission } from '@/lib/firestoreStore';

export type SubmittedReviewItem = {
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

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const EU_REGION_SUGGESTIONS = [
  'Amsterdam, NL',
  'Berlin, DE',
  'Munich, DE',
  'Paris, FR',
  'Lyon, FR',
  'Madrid, ES',
  'Barcelona, ES',
  'Vienna, AT',
  'Brussels, BE',
  'Milan, IT',
  'Warsaw, PL',
  'Dublin, IE',
];

export function ProductReviewForm({
  productSlug,
  productName,
  initialName = '',
  initialEmail = '',
  onSubmitted,
  compact = false,
}: {
  productSlug: string;
  productName: string;
  initialName?: string;
  initialEmail?: string;
  onSubmitted?: (review: SubmittedReviewItem, status: 'published' | 'pending') => void;
  compact?: boolean;
}) {
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [displayName, setDisplayName] = useState(initialName);
  const [region, setRegion] = useState('');
  const [showOrderVerify, setShowOrderVerify] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState(initialEmail);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    status: 'published' | 'pending';
    verified: boolean;
    message: string;
  } | null>(null);

  const activeStar = hoverRating ?? rating;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const cleanName = displayName.trim();
    const cleanRegion = region.trim();
    const cleanOrder = orderNumber.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanTitle.length < 3) {
      setError('Please enter a short review headline (at least 3 characters).');
      return;
    }
    if (cleanBody.length < 10) {
      setError('Please share at least 10 characters about packaging, delivery, or product quality.');
      return;
    }
    if (cleanName.length < 2) {
      setError('Please enter a display name (for example, Lukas M.).');
      return;
    }
    if (cleanOrder && !cleanEmail) {
      setError('Please include the checkout email matching your order number to verify your purchase.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/product/${encodeURIComponent(productSlug)}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          rating,
          title: cleanTitle,
          body: cleanBody,
          display_name: cleanName,
          region: cleanRegion || undefined,
          order_number: cleanOrder || undefined,
          email: cleanEmail || undefined,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        status?: 'published' | 'pending';
        verified_purchase?: boolean;
        message?: string;
        review?: SubmittedReviewItem;
      } | null;

      if (!response.ok) {
        setError(payload?.message || 'Could not submit your review. Please check the fields and try again.');
        return;
      }

      // Persist zero-PII record to Firestore so it enters the durable moderation queue across redeploys.
      await persistProductReviewSubmission({
        productSlug,
        productName,
        rating,
        title: cleanTitle,
        body: cleanBody,
        displayName: cleanName,
        region: cleanRegion || null,
        orderRefSubmitted: Boolean(cleanOrder && cleanEmail),
      }).catch(() => {
        // Non-fatal if offline; Express already processed submission
      });

      const finalStatus = payload?.status ?? 'pending';
      const isVerified = Boolean(payload?.verified_purchase);
      setResult({
        status: finalStatus,
        verified: isVerified,
        message:
          payload?.message ||
          (finalStatus === 'published'
            ? 'Thank you — your review is now live and featured on our reviews page.'
            : 'Thank you — your review has been saved and queued for moderator approval.'),
      });

      if (payload?.review) {
        onSubmitted?.(payload.review, finalStatus);
      }

      setTitle('');
      setBody('');
      setOrderNumber('');
    } catch {
      setError('Network error while submitting your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 sm:p-6" role="status">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-emerald-950">
                {result.status === 'published' ? 'Review Published' : 'Review Submitted'}
              </h3>
              {result.verified ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Verified purchase
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-emerald-900/85">{result.message}</p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold">
              <Link href="/reviews" className="text-brand hover:underline">
                View all customer reviews →
              </Link>
              <button
                type="button"
                onClick={() => setResult(null)}
                className="text-slate-600 hover:text-slate-900"
              >
                Write another review
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-xl border border-slate-200 bg-white ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'}`}
    >
      <div className="flex flex-col gap-1 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-900">Write a customer review</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Reviewing <span className="font-medium text-slate-700">{productName}</span>
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Feeds into /reviews
        </span>
      </div>

      {/* Star picker */}
      <div className="mt-4">
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
          Overall rating
        </label>
        <div
          className="mt-2 flex flex-wrap items-center gap-2"
          onMouseLeave={() => setHoverRating(null)}
        >
          <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((value) => {
              const filled = value <= activeStar;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                  onMouseEnter={() => setHoverRating(value)}
                  onClick={() => setRating(value)}
                  className="rounded-md p-1 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-brand/40"
                >
                  <Star
                    className={`h-6 w-6 ${
                      filled ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
            {activeStar}/5 · {RATING_LABELS[activeStar]}
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`rev-name-${productSlug}`} className="block text-xs font-semibold text-slate-700">
            Display name <span className="text-rose-500">*</span>
          </label>
          <input
            id={`rev-name-${productSlug}`}
            type="text"
            required
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Lukas M."
            className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor={`rev-region-${productSlug}`} className="block text-xs font-semibold text-slate-700">
            EU City / Country <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id={`rev-region-${productSlug}`}
            type="text"
            maxLength={80}
            list={`eu-regions-${productSlug}`}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="e.g. Munich, DE"
            className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none"
          />
          <datalist id={`eu-regions-${productSlug}`}>
            {EU_REGION_SUGGESTIONS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor={`rev-title-${productSlug}`} className="block text-xs font-semibold text-slate-700">
          Review headline <span className="text-rose-500">*</span>
        </label>
        <input
          id={`rev-title-${productSlug}`}
          type="text"
          required
          minLength={3}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Sealed vials and fast tracked EU delivery"
          className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none"
        />
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <label htmlFor={`rev-body-${productSlug}`} className="block text-xs font-semibold text-slate-700">
            Your review <span className="text-rose-500">*</span>
          </label>
          <span className="font-mono text-[11px] tabular-nums text-slate-400">{body.length}/1200</span>
        </div>
        <textarea
          id={`rev-body-${productSlug}`}
          required
          minLength={10}
          maxLength={1200}
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Share details on delivery speed, discreet packaging, manufacturer seals, or checkout experience."
          className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none"
        />
      </div>

      {/* Optional order verification */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
        <button
          type="button"
          onClick={() => setShowOrderVerify((v) => !v)}
          className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 hover:text-brand"
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Have an order number? Verify for a Verified Purchase badge
          </span>
          <span className="text-slate-400">{showOrderVerify ? 'Hide' : 'Add'}</span>
        </button>

        {showOrderVerify ? (
          <div className="mt-3 grid gap-3 border-t border-slate-200/80 pt-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`rev-order-${productSlug}`} className="block text-[11px] font-semibold text-slate-600">
                Order number
              </label>
              <input
                id={`rev-order-${productSlug}`}
                type="text"
                maxLength={40}
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="SS-2026-..."
                className="mt-1 min-h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 uppercase placeholder:normal-case focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor={`rev-email-${productSlug}`} className="block text-[11px] font-semibold text-slate-600">
                Checkout email (never published)
              </label>
              <input
                id={`rev-email-${productSlug}`}
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 min-h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-brand focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-500 sm:col-span-2">
              Checked against your order confirmation privately. Neither your email nor order number is ever displayed or stored with the public review.
            </p>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-slate-500">
          Verified orders publish right away; general submissions are reviewed before appearing on{' '}
          <Link href="/reviews" className="font-semibold text-brand hover:underline">
            /reviews
          </Link>
          .
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
        >
          {submitting ? 'Submitting…' : 'Submit review'}
        </button>
      </div>
    </form>
  );
}
