import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { StarRating } from '@/components/catalogue/LabVerificationBadge';
import { asList } from '@/lib/asList';
import type { ProductDetail } from '@/types';

type ReviewListItem = NonNullable<NonNullable<ProductDetail['reviews']>['items']>[number];

function PanelBody({
  product,
  tab,
  extraReviews = [],
  onWriteReview,
}: {
  product: ProductDetail;
  tab: string;
  extraReviews?: ReviewListItem[];
  onWriteReview?: () => void;
}) {
  const specifications = asList<NonNullable<ProductDetail['specifications']>[number]>(product.specifications);
  const shippingMethods = asList<NonNullable<ProductDetail['shipping_methods']>[number]>(product.shipping_methods);
  const faqs = asList<NonNullable<ProductDetail['faqs']>[number]>(product.faqs);
  const baseReviews = asList<ReviewListItem>(product.reviews?.items);
  const seenIds = new Set<string>();
  const reviewItems: ReviewListItem[] = [];
  for (const r of [...extraReviews, ...baseReviews]) {
    if (!seenIds.has(r.id)) {
      seenIds.add(r.id);
      reviewItems.push(r);
    }
  }

  if (tab === 'overview') {
    return (
      <div className="prose space-y-3 text-sm leading-relaxed text-slate-600">
        <p>{product.description || product.short_description || 'No overview is published for this product yet.'}</p>
        {product.ingredients ? <p><strong className="text-slate-900">Composition.</strong> {product.ingredients}</p> : null}
        {product.safety_guidelines ? <p><strong className="text-slate-900">Safety.</strong> {product.safety_guidelines}</p> : null}
        {product.content?.overview ? <p>{product.content.overview}</p> : null}
        {product.content?.important_information ? <p>{product.content.important_information}</p> : null}
      </div>
    );
  }

  if (tab === 'specifications') {
    return specifications.length > 0 ? (
      <dl className="grid gap-3 sm:grid-cols-2">
        {specifications.map((row) => (
          <div key={`${row.name}-${row.value}`} className="rounded-lg border border-slate-200 px-3 py-2">
            <dt className="text-xs uppercase tracking-wider text-slate-500">{row.name}</dt>
            <dd className="mt-1 text-sm text-slate-900">{row.value}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <p className="text-sm text-slate-500">No public specifications are available.</p>
    );
  }

  if (tab === 'documentation') {
    const docs = [product.content?.documentation, product.content?.manufacturer_information, product.content?.packaging_information, product.lab_verification_reference ? `Reference ${product.lab_verification_reference}` : null].filter(Boolean);
    return docs.length > 0 ? (
      <div className="space-y-3 text-sm text-slate-600">
        {docs.map((item) => (
          <p key={String(item)}>{item}</p>
        ))}
      </div>
    ) : (
      <p className="text-sm text-slate-500">No verified documentation is attached to this product.</p>
    );
  }

  if (tab === 'shipping') {
    return (
      <div className="space-y-3 text-sm text-slate-600">
        {product.content?.shipping_information ? <p>{product.content.shipping_information}</p> : <p>Shipping options and free-delivery eligibility are confirmed from the live basket.</p>}
        {shippingMethods.map((method) => (
          <p key={method.code}>{method.name}{method.estimated_days ? ` · ${method.estimated_days}` : ''}</p>
        ))}
        {product.content?.storage_information ? <p>{product.content.storage_information}</p> : null}
      </div>
    );
  }

  if (tab === 'faqs') {
    return faqs.length > 0 ? (
      <dl className="space-y-3">
        {faqs.map((item) => (
          <div key={item.question} className="rounded-lg border border-slate-200 p-3">
            <dt className="font-semibold text-slate-900">{item.question}</dt>
            <dd className="mt-1 text-sm text-slate-600">{item.answer}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <p className="text-sm text-slate-500">No FAQs are configured for this product.</p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {reviewItems.length > 0
            ? `${reviewItems.length} approved customer review${reviewItems.length === 1 ? '' : 's'}`
            : 'No approved reviews for this item yet — be the first to share your feedback.'}
        </p>
        {onWriteReview ? (
          <button
            type="button"
            onClick={onWriteReview}
            className="text-xs font-semibold text-brand hover:underline"
          >
            Write a review ↓
          </button>
        ) : null}
      </div>

      {reviewItems.length > 0 ? (
        <ul className="space-y-3">
          {reviewItems.map((review) => (
            <li key={review.id} className="rounded-xl border border-slate-200 bg-white p-4">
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
              <p className="mt-2.5 text-sm font-semibold text-slate-900">{review.title || 'Customer review'}</p>
              {review.body ? <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{review.body}</p> : null}
              <p className="mt-2.5 text-xs text-slate-500">
                {review.display_name || 'Verified EU customer'}
                {review.created_at
                  ? ` · ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(review.created_at))}`
                  : ''}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ProductInfoPanels({
  product,
  extraReviews = [],
  onWriteReview,
}: {
  product: ProductDetail;
  extraReviews?: ReviewListItem[];
  onWriteReview?: () => void;
}) {
  const faqs = asList<NonNullable<ProductDetail['faqs']>[number]>(product.faqs);
  const reviewCount = useMemo(() => {
    const ids = new Set<string>();
    for (const r of [...extraReviews, ...asList<ReviewListItem>(product.reviews?.items)]) {
      ids.add(r.id);
    }
    return ids.size;
  }, [extraReviews, product.reviews?.items]);

  const tabs = useMemo(() => {
    const items = [
      { id: 'overview', label: 'Overview' },
      { id: 'specifications', label: 'Specifications' },
      { id: 'documentation', label: 'Documentation' },
      { id: 'shipping', label: 'Shipping' },
      { id: 'faqs', label: 'FAQs' },
      { id: 'reviews', label: reviewCount > 0 ? `Reviews (${reviewCount})` : 'Reviews' },
    ];
    return items.filter((tab) => {
      if (tab.id === 'faqs') return faqs.length > 0;
      if (tab.id === 'documentation') return Boolean(product.content?.documentation || product.lab_verification_reference);
      return true;
    });
  }, [product, faqs.length, reviewCount]);

  const [active, setActive] = useState(tabs[0]?.id ?? 'overview');

  return (
    <section className="mt-12">
      <div className="hidden border-b border-slate-200 md:block">
        <div role="tablist" aria-label="Product information" className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={active === tab.id}
              aria-controls={`panel-${tab.id}`}
              className={`min-h-11 px-4 text-sm ${active === tab.id ? 'border-b-2 border-blue-500 text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}
              onClick={() => setActive(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} className="py-6">
          <PanelBody
            product={product}
            tab={active}
            extraReviews={extraReviews}
            onWriteReview={onWriteReview}
          />
        </div>
      </div>

      <div className="space-y-3 md:hidden">
        {tabs.map((tab) => (
          <details key={tab.id} open={tab.id === 'overview'} className="rounded-xl border border-slate-200">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-900">{tab.label}</summary>
            <div className="border-t border-slate-200 px-4 py-4">
              <PanelBody
                product={product}
                tab={tab.id}
                extraReviews={extraReviews}
                onWriteReview={onWriteReview}
              />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
