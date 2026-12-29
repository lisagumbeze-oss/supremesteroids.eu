import { Link, usePage } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { BackInStockAlert } from '@/components/catalogue/BackInStockAlert';
import { LabVerificationBadge, StarRating } from '@/components/catalogue/LabVerificationBadge';
import { PriceDisplay } from '@/components/catalogue/PriceDisplay';
import { VolumeTierSelector } from '@/components/catalogue/VolumeTierSelector';
import { asList } from '@/lib/asList';
import { addCartItem } from '@/lib/cartApi';
import { formatMoney } from '@/lib/money';
import type { HomepagePayload, ProductDetail } from '@/types';

type StoreReviewItem = NonNullable<HomepagePayload['reviews']>[number];

export function QuickView({ slug, open, onClose }: { slug: string | null; open: boolean; onClose: () => void }) {
  const page = usePage<{ auth?: { user?: { email?: string } | null } }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [storeReviews, setStoreReviews] = useState<StoreReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!open || !slug) {
      return;
    }
    setLoading(true);
    setError(null);
    setProduct(null);
    setStoreReviews([]);
    setQuantity(1);
    setImgFailed(false);
    void fetch(`/product/${slug}/quick-view`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('unavailable');
        }
        return response.json();
      })
      .then((payload: { product: ProductDetail; store_reviews?: HomepagePayload['reviews'] }) => {
        setProduct(payload.product);
        setStoreReviews(asList<StoreReviewItem>(payload.store_reviews));
        const variants = asList<NonNullable<ProductDetail['variants']>[number]>(payload.product.variants);
        setVariantId(variants[0]?.id ?? '');
      })
      .catch(() => setError('This product is unavailable right now.'))
      .finally(() => setLoading(false));
  }, [open, slug]);

  const variants = asList<NonNullable<ProductDetail['variants']>[number]>(product?.variants);
  const images = asList<NonNullable<ProductDetail['images']>[number]>(product?.images);
  const selectedVariant = variants.find((variant) => variant.id === variantId);
  const canBuy = selectedVariant ? selectedVariant.is_purchasable : Boolean(product?.is_purchasable);
  const pricing = selectedVariant
    ? {
        currency: product?.pricing?.currency ?? 'EUR',
        base_price: selectedVariant.compare_at_price ?? selectedVariant.effective_price,
        sale_price: selectedVariant.is_on_sale ? selectedVariant.effective_price : null,
        effective_price: selectedVariant.effective_price,
        is_on_sale: Boolean(selectedVariant.is_on_sale),
        discount_percent: product?.pricing?.discount_percent ?? null,
      }
    : product?.pricing;

  const effectiveNum = pricing?.effective_price ? Number(pricing.effective_price) : null;
  const cryptoPrice =
    effectiveNum !== null && Number.isFinite(effectiveNum) && effectiveNum > 0
      ? (effectiveNum * 0.8).toFixed(2)
      : null;

  const productReviews = asList<NonNullable<NonNullable<ProductDetail['reviews']>['items']>[number]>(
    product?.reviews?.items,
  );
  const hasProductReviews = productReviews.length > 0;

  return (
    <Dialog open={open} onClose={onClose} title={product?.name ?? 'Quick view'}>
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2" aria-busy="true">
          <Skeleton className="aspect-square w-full" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      ) : null}

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}

      {product ? (
        <div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white">
              {images[0]?.url && !imgFailed ? (
                <img
                  src={images[0].url}
                  alt={images[0].alt_text || product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-500">No image</div>
              )}
            </div>
            <div>
              {product.brand ? <p className="text-sm font-semibold text-blue-600">{product.brand.name}</p> : null}
              <h3 className="mt-1 text-2xl font-semibold text-slate-900">{product.name}</h3>
              <div className="mt-4">
                <PriceDisplay pricing={pricing} />
                {cryptoPrice ? (
                  <p className="mt-1 font-mono text-xs font-medium tabular-nums text-emerald-700">
                    {formatMoney(cryptoPrice, pricing?.currency)} with crypto (20% off)
                  </p>
                ) : null}
              </div>
              <p className="mt-2 text-sm text-emerald-600">{selectedVariant?.stock?.label ?? product.stock?.label}</p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{product.short_description}</p>

              <div className="mt-4">
                <LabVerificationBadge
                  batchNumber={product.batch_number}
                  reference={product.lab_verification_reference}
                  compact
                />
              </div>

              {canBuy && effectiveNum !== null && effectiveNum > 0 ? (
                <div className="mt-4">
                  <VolumeTierSelector
                    compact
                    unitPrice={effectiveNum}
                    quantity={quantity}
                    onSelectQuantity={setQuantity}
                    currency={pricing?.currency ?? 'EUR'}
                  />
                </div>
              ) : (
                <div className="mt-4">
                  <BackInStockAlert
                    compact
                    slug={product.slug}
                    productName={product.name}
                    variantId={variantId || null}
                    initialEmail={page.props.auth?.user?.email ?? ''}
                  />
                </div>
              )}

              {variants.length ? (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Choose option</p>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm ${variantId === variant.id ? 'border-blue-500 text-blue-600' : 'border-slate-200 text-slate-800'}`}
                        onClick={() => setVariantId(variant.id)}
                      >
                        {variant.name}
                        <span className="mt-1 block text-xs text-slate-500">
                          {formatMoney(variant.effective_price, product.pricing?.currency)} · {variant.stock?.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  variant="gold"
                  className="min-h-12"
                  disabled={!canBuy}
                  isLoading={adding}
                  onClick={() => {
                    if (!canBuy || adding) {
                      return;
                    }
                    setAdding(true);
                    void addCartItem({
                      product_id: product.id,
                      product_variant_id: variantId || null,
                      quantity,
                    })
                      .then(() => {
                        window.dispatchEvent(new CustomEvent('ss:open-cart'));
                        onClose();
                      })
                      .catch(() => {
                        setError('This item could not be added.');
                      })
                      .finally(() => setAdding(false));
                  }}
                >
                  {canBuy ? (quantity > 1 ? `Add ${quantity} to cart` : 'Add to cart') : 'Unavailable'}
                </Button>
                <Link href={`/product/${product.slug}`} className="inline-flex min-h-12 items-center px-2 text-sm font-medium text-blue-600 hover:underline">
                  View full details
                </Link>
              </div>
            </div>
          </div>

          {hasProductReviews || storeReviews.length > 0 ? (
            <div className="mt-6 border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {hasProductReviews ? 'Verified Customer Reviews' : 'Recent verified store reviews'}
                  </h4>
                  {hasProductReviews ? (
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                      <StarRating rating={product.reviews?.average ?? 5} size="xs" />
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {(product.reviews?.average ?? 5).toFixed(1)}
                      </span>
                      <span>({product.reviews?.count ?? productReviews.length} verified review{(product.reviews?.count ?? productReviews.length) === 1 ? '' : 's'})</span>
                    </div>
                  ) : (
                    <p className="mt-0.5 text-xs text-slate-500">
                      No reviews for this listing yet — feedback from recent verified EU orders.
                    </p>
                  )}
                </div>
                <Link
                  href={`/product/${product.slug}#reviews`}
                  onClick={onClose}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Read &amp; submit reviews
                </Link>
              </div>

              <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                {hasProductReviews
                  ? productReviews.slice(0, 2).map((review) => (
                      <article key={review.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <StarRating rating={review.rating} size="xs" />
                          {review.verified_purchase ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Verified purchase
                            </span>
                          ) : null}
                        </div>
                        {review.title ? (
                          <p className="mt-2 text-xs font-semibold text-slate-900">{review.title}</p>
                        ) : null}
                        {review.body ? (
                          <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{review.body}</p>
                        ) : null}
                        <p className="mt-2 text-[11px] text-slate-500">{review.display_name || 'Verified EU customer'}</p>
                      </article>
                    ))
                  : storeReviews.slice(0, 2).map((review) => (
                      <article key={review.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <StarRating rating={review.rating} size="xs" />
                          {review.verified_purchase ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Verified purchase
                            </span>
                          ) : null}
                        </div>
                        {review.title ? (
                          <p className="mt-2 text-xs font-semibold text-slate-900">{review.title}</p>
                        ) : null}
                        {review.body ? (
                          <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{review.body}</p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                          <span>{review.display_name || 'Verified EU customer'}</span>
                          {review.product_url && review.product_name ? (
                            <Link
                              href={review.product_url}
                              onClick={onClose}
                              className="truncate font-medium text-blue-600 hover:underline"
                            >
                              {review.product_name}
                            </Link>
                          ) : null}
                        </div>
                      </article>
                    ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
